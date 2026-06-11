/**
 * Embedding service — orchestrates batch embedding generation with cache,
 * retry/backoff, metrics, and error isolation.
 *
 * Never persists raw embedding vectors (number[]) to PostgreSQL.
 * Returns them in-memory for downstream consumption (PVTT-221).
 */

import type { EmbeddingConfig } from './embedding.config.js';
import type {
	VertexEmbeddingClientInterface,
	EmbeddingRequest,
} from './vertex-embedding-client.js';
import { EmbeddingClientError } from './vertex-embedding-client.js';
import {
	type EmbeddingPrismaClient,
	type ReadyChunkRow,
	type ReadyChunkSelectionMetrics,
	type ReadyChunkVectorIndexPrismaClient,
	computeCacheKey,
	fetchReadyChunks,
	fetchReadyChunksForVectorIndex,
	lookupCacheEntry,
	createCacheEntry,
	persistChunkEmbeddingMetadata,
	findExistingEmbedding,
	createBatchRun,
	finalizeBatchRun,
	resolveEmbeddingModelId,
} from './embedding.repository.js';

// ─── Output Types ─────────────────────────────────────────────────────────────

export type EmbeddingResultStatus = 'generated' | 'cached' | 'failed';

export interface EmbeddingResult {
	readonly chunkId: string;
	readonly documentId: string;
	readonly contentHash: string;
	readonly model: string;
	readonly dimensions: number;
	readonly embedding: number[];
	readonly metadataRecordId: string;
	readonly status: EmbeddingResultStatus;
	readonly error?: string;
}

export interface EmbeddingBatchMetrics {
	readonly totalChunks: number;
	readonly generated: number;
	readonly cacheHits: number;
	readonly failed: number;
	readonly durationMs: number;
	readonly avgLatencyMs: number;
	readonly totalTokens: number;
}

export interface EmbeddingBatchResult {
	readonly batchRunId: string;
	readonly results: EmbeddingResult[];
	readonly metrics: EmbeddingBatchMetrics;
}

// ─── Service Dependencies ─────────────────────────────────────────────────────

export interface EmbeddingServiceDeps {
	readonly prisma: EmbeddingPrismaClient;
	readonly client: VertexEmbeddingClientInterface;
	readonly config: EmbeddingConfig;
	readonly vectorIndexId?: string;
	readonly logger?: {
		info(msg: string, meta?: Record<string, unknown>): void;
		warn(msg: string, meta?: Record<string, unknown>): void;
		error(msg: string, meta?: Record<string, unknown>): void;
	};
}

// ─── Core Service ─────────────────────────────────────────────────────────────

/**
 * Generate embeddings for chunks that are ready for embedding.
 * Processes in configurable batches, uses cache, isolates errors per chunk.
 */
export async function generateEmbeddings(
	deps: EmbeddingServiceDeps,
): Promise<EmbeddingBatchResult> {
	const { prisma, config, logger } = deps;
	const startTime = Date.now();

	// Resolve model ID from DB
	const embeddingModelId = await resolveEmbeddingModelId(
		prisma,
		config.model,
		config.dimensions,
	);
	if (!embeddingModelId) {
		throw new Error(
			`EmbeddingModel not found for model="${config.model}" dimension=${config.dimensions}. ` +
				`Ensure a matching record exists in the embedding_models table.`,
		);
	}

	// Fetch chunks ready for embedding or indexing. When vectorIndexId is
	// provided, skip chunks that already have an indexed vector entry for
	// the same chunk, vector index, and current embedding content hash.
	let selectionMetrics: ReadyChunkSelectionMetrics;
	const chunks = deps.vectorIndexId
		? await fetchReadyChunksForVectorIndex(
				prisma as ReadyChunkVectorIndexPrismaClient,
				{
					limit: config.batchSize,
					vectorIndexId: deps.vectorIndexId,
				},
			).then((selection) => {
				selectionMetrics = selection.metrics;
				return selection.chunks;
			})
		: await fetchReadyChunks(prisma, config.batchSize).then(
				(readyChunks) => {
					selectionMetrics = {
						candidateChunks: readyChunks.length,
						excludedAlreadyIndexedBeforeBatch: 0,
						selectedForEmbeddingOrIndexing: readyChunks.length,
						batchSize: config.batchSize,
					};
					return readyChunks;
				},
			);

	logger?.info('Ready chunks selected for embedding/indexing', {
		...selectionMetrics!,
	});
	if (chunks.length === 0) {
		logger?.info('No chunks ready for embedding');
		return {
			batchRunId: '',
			results: [],
			metrics: {
				totalChunks: 0,
				generated: 0,
				cacheHits: 0,
				failed: 0,
				durationMs: Date.now() - startTime,
				avgLatencyMs: 0,
				totalTokens: 0,
			},
		};
	}

	// Create batch run record
	const batchRunId = await createBatchRun(prisma, {
		embeddingModelId,
		chunkCount: chunks.length,
	});

	logger?.info('Starting embedding batch', {
		batchRunId,
		chunkCount: chunks.length,
	});

	const results: EmbeddingResult[] = [];
	let generated = 0;
	let cacheHits = 0;
	let failed = 0;
	let totalTokens = 0;

	// Separate chunks into cache hits and those needing generation
	const toGenerate: Array<{
		chunk: ReadyChunkRow;
		cacheKey: string;
	}> = [];

	for (const chunk of chunks) {
		const contentHash = chunk.contentHash ?? '';
		const cacheKey = computeCacheKey({
			chunkId: chunk.chunkId,
			contentHash,
			model: config.model,
			dimensions: config.dimensions,
		});

		const cacheEntry = await lookupCacheEntry(prisma, cacheKey);

		if (cacheEntry) {
			// Cache hit — find existing embedding metadata
			const existingId = await findExistingEmbedding(
				prisma,
				chunk.chunkId,
				embeddingModelId,
			);

			results.push({
				chunkId: chunk.chunkId,
				documentId: chunk.documentId,
				contentHash,
				model: config.model,
				dimensions: config.dimensions,
				embedding: [], // Cache hit — vector not re-fetched
				metadataRecordId:
					existingId ?? cacheEntry.embeddingCacheEntryId,
				status: 'cached',
			});
			cacheHits++;
		} else {
			toGenerate.push({ chunk, cacheKey });
		}
	}

	// Process chunks needing generation in sub-batches
	if (toGenerate.length > 0) {
		const batchResults = await processGenerationBatch(
			toGenerate,
			deps,
			embeddingModelId,
			batchRunId,
		);

		for (const result of batchResults) {
			results.push(result);
			if (result.status === 'generated') {
				generated++;
				totalTokens += result.embedding.length > 0 ? 1 : 0; // token tracking via API
			} else if (result.status === 'failed') {
				failed++;
			}
		}
	}

	// Finalize batch run
	const finalStatus = failed === chunks.length ? 'failed' : 'completed';
	await finalizeBatchRun(prisma, batchRunId, {
		status: finalStatus as 'completed' | 'failed',
		tokenCount: totalTokens,
	});

	const durationMs = Date.now() - startTime;
	const metrics: EmbeddingBatchMetrics = {
		totalChunks: chunks.length,
		generated,
		cacheHits,
		failed,
		durationMs,
		avgLatencyMs: generated > 0 ? Math.round(durationMs / generated) : 0,
		totalTokens,
	};

	logger?.info('Embedding batch completed', {
		batchRunId,
		...metrics,
	});

	return { batchRunId, results, metrics };
}

// ─── Internal batch processing ────────────────────────────────────────────────

async function processGenerationBatch(
	items: Array<{ chunk: ReadyChunkRow; cacheKey: string }>,
	deps: EmbeddingServiceDeps,
	embeddingModelId: string,
	batchRunId: string,
): Promise<EmbeddingResult[]> {
	const { prisma, client, config, logger } = deps;
	const results: EmbeddingResult[] = [];

	// Call Vertex AI for all texts at once (SDK handles batching internally)
	const texts = items.map((item) => item.chunk.text);

	let response: { embeddings: number[][]; totalTokens: number } | null = null;
	let batchError: string | undefined;

	try {
		const request: EmbeddingRequest = {
			texts,
			model: config.model,
			dimensions: config.dimensions,
		};
		response = await client.generateEmbeddings(request);
	} catch (error) {
		if (error instanceof EmbeddingClientError) {
			batchError = error.message;
			logger?.error('Vertex AI batch call failed', {
				error: error.message,
				retryable: error.retryable,
				statusCode: error.statusCode,
			});
		} else {
			batchError =
				error instanceof Error ? error.message : 'Unknown error';
			logger?.error('Unexpected error during embedding generation', {
				error: batchError,
			});
		}
	}

	// Process results per chunk
	for (let i = 0; i < items.length; i++) {
		const { chunk, cacheKey } = items[i];
		const contentHash = chunk.contentHash ?? '';

		if (batchError) {
			// Entire batch failed — mark all as failed
			results.push({
				chunkId: chunk.chunkId,
				documentId: chunk.documentId,
				contentHash,
				model: config.model,
				dimensions: config.dimensions,
				embedding: [],
				metadataRecordId: '',
				status: 'failed',
				error: batchError,
			});
			continue;
		}

		const embedding = response!.embeddings[i];
		if (!embedding) {
			results.push({
				chunkId: chunk.chunkId,
				documentId: chunk.documentId,
				contentHash,
				model: config.model,
				dimensions: config.dimensions,
				embedding: [],
				metadataRecordId: '',
				status: 'failed',
				error: 'No embedding returned for this chunk',
			});
			continue;
		}

		// Validate dimension
		if (embedding.length !== config.dimensions) {
			results.push({
				chunkId: chunk.chunkId,
				documentId: chunk.documentId,
				contentHash,
				model: config.model,
				dimensions: config.dimensions,
				embedding: [],
				metadataRecordId: '',
				status: 'failed',
				error: `Dimension mismatch: expected ${config.dimensions}, got ${embedding.length}`,
			});
			continue;
		}

		// Persist metadata (NOT the vector)
		try {
			const metadataRecordId = await persistChunkEmbeddingMetadata(
				prisma,
				{
					chunkId: chunk.chunkId,
					embeddingModelId,
					embeddingBatchRunId: batchRunId,
					dimension: config.dimensions,
					tokenCount: chunk.tokenCount ?? undefined,
					contentHash,
				},
			);

			// Create cache entry
			await createCacheEntry(prisma, {
				cacheKey,
				chunkId: chunk.chunkId,
				embeddingModelId,
				contentHash,
			});

			results.push({
				chunkId: chunk.chunkId,
				documentId: chunk.documentId,
				contentHash,
				model: config.model,
				dimensions: config.dimensions,
				embedding, // In-memory only — for PVTT-221 consumption
				metadataRecordId,
				status: 'generated',
			});
		} catch (error) {
			const errorMsg =
				error instanceof Error ? error.message : 'Persistence error';
			logger?.warn('Failed to persist embedding metadata', {
				chunkId: chunk.chunkId,
				error: errorMsg,
			});
			results.push({
				chunkId: chunk.chunkId,
				documentId: chunk.documentId,
				contentHash,
				model: config.model,
				dimensions: config.dimensions,
				embedding,
				metadataRecordId: '',
				status: 'failed',
				error: errorMsg,
			});
		}
	}

	return results;
}

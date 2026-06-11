/**
 * Vector index sync service — orchestrates indexing embeddings into
 * Vertex AI Vector Search with state tracking per chunk.
 *
 * Consumes EmbeddingResult[] from PVTT-222 (vectors in memory).
 * Never persists embedding vectors (number[]) to PostgreSQL.
 */

import type {
	EmbeddingBatchMetrics,
	EmbeddingResult,
} from './embedding.service.js';
import type { VectorIndexConfig } from './vector-index.config.js';
import {
	type VectorIndexPrismaClient,
	createIndexingRun,
	createPendingEntry,
	finalizeIndexingRun,
	findActiveEntry,
	markEntriesStale,
	markEntryFailed,
	markEntryIndexed,
	markEntryRemoved,
	resolveVectorIndex,
} from './vector-index.repository.js';
import type {
	Datapoint,
	NumericRestrict,
	Restrict,
	VectorSearchClientInterface,
} from './vector-search-client.js';
import { VectorSearchClientError } from './vector-search-client.js';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface VectorSyncDeps {
	readonly prisma: VectorIndexPrismaClient;
	readonly vectorSearchClient: VectorSearchClientInterface;
	readonly config: VectorIndexConfig;
	readonly correlationId?: string;
	readonly logger?: {
		info(msg: string, meta?: Record<string, unknown>): void;
		warn(msg: string, meta?: Record<string, unknown>): void;
		error(msg: string, meta?: Record<string, unknown>): void;
	};
}

export interface ChunkContext {
	readonly documentId: string;
	readonly chunkId: string;
	readonly driveFileId?: string;
	readonly clientId?: string;
	readonly rfc?: string;
	readonly year?: number;
	readonly period?: string;
	readonly documentType?: string;
	readonly sourcePath?: string;
	readonly accessRoleTags?: string[];
}

export interface VectorSyncResult {
	readonly indexingRunId: string;
	readonly indexed: number;
	readonly skippedAlreadyIndexed: number;
	readonly staleMarked: number;
	readonly removed: number;
	readonly failed: number;
	readonly durationMs: number;
	readonly embeddingMetrics?: EmbeddingBatchMetrics;
}

interface PreparedDatapoint {
	readonly entryId: string;
	readonly datapoint: Datapoint;
}

// ─── Metadata Builder ─────────────────────────────────────────────────────────

/**
 * Build filterable restricts and numeric restricts from chunk context.
 * Omits null/undefined values. Normalizes strings.
 */
export function buildDatapointRestricts(context: ChunkContext): {
	restricts: Restrict[];
	numericRestricts: NumericRestrict[];
} {
	const restricts: Restrict[] = [];
	const numericRestricts: NumericRestrict[] = [];

	const addRestrict = (namespace: string, value: string | undefined) => {
		if (!value) return;
		const normalized = value.trim().toLowerCase();
		if (normalized.length === 0) return;
		restricts.push({ namespace, allowList: [normalized] });
	};

	addRestrict('documentId', context.documentId);
	addRestrict('chunkId', context.chunkId);
	addRestrict('driveFileId', context.driveFileId);
	addRestrict('clientId', context.clientId);
	addRestrict('rfc', context.rfc);
	addRestrict('documentType', context.documentType);
	addRestrict('sourcePath', context.sourcePath);

	// Period as string token (e.g., "2024-03")
	addRestrict('period', context.period);

	// Year as both numeric restrict and string token
	if (context.year !== undefined && context.year !== null) {
		numericRestricts.push({
			namespace: 'year',
			valueInt: context.year,
		});
		addRestrict('yearToken', String(context.year));
	}

	// Access role tags — multiple tokens
	if (context.accessRoleTags && context.accessRoleTags.length > 0) {
		const normalizedTags = context.accessRoleTags
			.map((tag) => tag.trim().toLowerCase())
			.filter((tag) => tag.length > 0);
		if (normalizedTags.length > 0) {
			restricts.push({
				namespace: 'accessRoleTags',
				allowList: normalizedTags,
			});
		}
	}

	return { restricts, numericRestricts };
}

// ─── Core Service ─────────────────────────────────────────────────────────────

/**
 * Sync embedding results to Vertex AI Vector Search.
 * Processes in configurable batches, isolates errors per chunk.
 */
export async function syncToVectorIndex(
	deps: VectorSyncDeps,
	embeddingResults: EmbeddingResult[],
	chunkContexts?: Map<string, ChunkContext>,
	embeddingMetrics?: EmbeddingBatchMetrics,
): Promise<VectorSyncResult> {
	const { prisma, vectorSearchClient, config, logger, correlationId } = deps;
	const startTime = Date.now();

	const logMeta = correlationId ? { correlationId } : {};

	// Resolve VectorIndex from config
	const indexName = config.indexResourceName;
	const vectorIndexId = await resolveVectorIndex(prisma, indexName);
	if (!vectorIndexId) {
		throw new Error(
			`VectorIndex not found for indexName="${indexName}". ` +
				`Ensure a matching record exists in the vector_indexes table.`,
		);
	}

	// Create IndexingRun
	const indexingRunId = await createIndexingRun(prisma, {
		vectorIndexId,
	});

	logger?.info('Starting vector sync', {
		...logMeta,
		indexingRunId,
		totalResults: embeddingResults.length,
		indexResourceName: config.indexResourceName,
	});

	let indexed = 0;
	let skippedAlreadyIndexed = 0;
	let staleMarked = 0;
	const removed = 0;
	let failed = 0;

	const generatedEmbeddings = embeddingResults.filter(
		(r) => r.status === 'generated',
	).length;
	const cachedEmbeddings = embeddingResults.filter(
		(r) => r.status === 'cached',
	).length;

	// Filter to only generated or cached results with actual vectors.
	const indexableResults = embeddingResults.filter(
		(r) =>
			(r.status === 'generated' || r.status === 'cached') &&
			r.embedding.length > 0,
	);
	const indexableFromGenerated = indexableResults.filter(
		(r) => r.status === 'generated',
	).length;
	const indexableFromCache = indexableResults.filter(
		(r) => r.status === 'cached',
	).length;

	logger?.info('Vector sync indexable embeddings', {
		...logMeta,
		generatedEmbeddings,
		cachedEmbeddings,
		indexableFromGenerated,
		indexableFromCache,
	});

	// Collect stale chunk IDs (chunks with new embeddings that may replace old ones)
	const staleChunkIds: string[] = [];

	// Prepare datapoints
	const prepared: PreparedDatapoint[] = [];
	let missingContext = 0;

	for (const result of indexableResults) {
		// Check if active entry already exists for this chunk+hash+index
		const existing = await findActiveEntry(
			prisma,
			result.chunkId,
			vectorIndexId,
			result.contentHash,
		);

		if (existing) {
			skippedAlreadyIndexed++;
			continue;
		}

		// Check for existing entry with different contentHash → mark stale
		const existingDifferentHash = await findActiveEntry(
			prisma,
			result.chunkId,
			vectorIndexId,
		);
		if (existingDifferentHash) {
			staleChunkIds.push(result.chunkId);
		}

		// Validate dimension
		if (
			result.embedding.length !== config.batchSize &&
			result.dimensions !== result.embedding.length
		) {
			logger?.warn('Dimension mismatch, skipping chunk', {
				...logMeta,
				chunkId: result.chunkId,
				expected: result.dimensions,
				got: result.embedding.length,
			});
			failed++;
			continue;
		}

		// Build context for metadata
		const loadedContext = chunkContexts?.get(result.chunkId);
		if (chunkContexts && !loadedContext) {
			missingContext++;
		}
		const context: ChunkContext = loadedContext ?? {
			documentId: result.documentId,
			chunkId: result.chunkId,
		};

		const { restricts, numericRestricts } =
			buildDatapointRestricts(context);

		// Datapoint ID = chunkId (UUID, globally unique)
		const datapointId = result.chunkId;

		// Create pending entry in DB
		try {
			const entryId = await createPendingEntry(prisma, {
				vectorIndexId,
				embeddingId: result.metadataRecordId,
				chunkId: result.chunkId,
				documentId: result.documentId,
				externalVectorId: datapointId,
				contentHash: result.contentHash,
				driveFileId: context.driveFileId,
				metadataJson: { restricts, numericRestricts },
			});

			prepared.push({
				entryId,
				datapoint: {
					datapointId,
					featureVector: result.embedding,
					restricts: restricts.length > 0 ? restricts : undefined,
					numericRestricts:
						numericRestricts.length > 0
							? numericRestricts
							: undefined,
				},
			});
		} catch (error) {
			const errorMsg =
				error instanceof Error ? error.message : 'DB error';
			logger?.warn('Failed to create pending entry', {
				...logMeta,
				chunkId: result.chunkId,
				error: errorMsg,
			});
			failed++;
		}
	}

	logger?.info('Vector sync preparation summary', {
		...logMeta,
		generatedEmbeddings,
		cachedEmbeddings,
		indexableFromGenerated,
		indexableFromCache,
		alreadyIndexed: skippedAlreadyIndexed,
		missingContext,
		prepared: prepared.length,
	});

	// Mark stale entries
	if (staleChunkIds.length > 0) {
		staleMarked = await markEntriesStale(
			prisma,
			staleChunkIds,
			vectorIndexId,
		);
		logger?.info('Marked entries as stale', {
			...logMeta,
			staleCount: staleMarked,
		});
	}

	// Batch upsert to Vector Search
	if (prepared.length > 0 && !config.dryRun) {
		const batches = chunkArray(prepared, config.batchSize);

		for (const batch of batches) {
			const batchStart = Date.now();

			try {
				await vectorSearchClient.upsertDatapoints({
					indexResourceName: config.indexResourceName,
					datapoints: batch.map((p) => p.datapoint),
				});

				const latencyMs = Date.now() - batchStart;

				// Mark all in batch as indexed
				for (const item of batch) {
					try {
						await markEntryIndexed(prisma, item.entryId, latencyMs);
						indexed++;
					} catch {
						logger?.warn('Failed to mark entry indexed', {
							...logMeta,
							entryId: item.entryId,
						});
						failed++;
					}
				}
			} catch (error) {
				// Batch-level failure — try individual upserts as fallback
				const safeError =
					error instanceof VectorSearchClientError
						? error
						: new VectorSearchClientError(
								error instanceof Error
									? error.message
									: 'Unknown error',
								undefined,
								false,
							);

				logger?.error('Batch upsert failed, trying individual', {
					...logMeta,
					error: safeError.message,
					batchSize: batch.length,
				});

				for (const item of batch) {
					try {
						const itemStart = Date.now();
						await vectorSearchClient.upsertDatapoints({
							indexResourceName: config.indexResourceName,
							datapoints: [item.datapoint],
						});
						await markEntryIndexed(
							prisma,
							item.entryId,
							Date.now() - itemStart,
						);
						indexed++;
					} catch (itemError) {
						const itemSafeError =
							itemError instanceof VectorSearchClientError
								? itemError
								: new VectorSearchClientError(
										itemError instanceof Error
											? itemError.message
											: 'Unknown error',
										undefined,
										false,
									);
						await markEntryFailed(
							prisma,
							item.entryId,
							itemSafeError.statusCode?.toString() ?? 'UNKNOWN',
							itemSafeError.message,
						);
						failed++;
					}
				}
			}
		}
	} else if (config.dryRun) {
		logger?.info('Dry run — skipping Vector Search upsert', {
			...logMeta,
			wouldUpsert: prepared.length,
		});
		skippedAlreadyIndexed += prepared.length;
	}

	// Finalize run
	const finalStatus =
		failed === prepared.length && prepared.length > 0
			? 'failed'
			: 'completed';
	await finalizeIndexingRun(prisma, indexingRunId, {
		entriesAttempted: prepared.length,
		entriesIndexed: indexed,
		entriesFailed: failed,
		status: finalStatus as 'completed' | 'failed',
	});

	const durationMs = Date.now() - startTime;

	const result: VectorSyncResult = {
		indexingRunId,
		indexed,
		skippedAlreadyIndexed,
		staleMarked,
		removed,
		failed,
		durationMs,
		embeddingMetrics,
	};

	logger?.info('Vector sync completed', {
		...logMeta,
		...result,
	});

	return result;
}

// ─── Removal Service ──────────────────────────────────────────────────────────

/**
 * Remove datapoints for entries that should no longer be indexed.
 * Call separately when documents become non-searchable.
 */
export async function removeStaleDatapoints(
	deps: VectorSyncDeps,
	entryIds: Array<{ entryId: string; datapointId: string }>,
): Promise<{ removed: number; failed: number }> {
	const { prisma, vectorSearchClient, config, logger, correlationId } = deps;
	const logMeta = correlationId ? { correlationId } : {};

	let removed = 0;
	let failed = 0;

	if (entryIds.length === 0) return { removed, failed };

	const datapointIds = entryIds.map((e) => e.datapointId);

	try {
		await vectorSearchClient.removeDatapoints({
			indexResourceName: config.indexResourceName,
			datapointIds,
		});

		for (const entry of entryIds) {
			await markEntryRemoved(prisma, entry.entryId);
			removed++;
		}
	} catch (error) {
		const safeError =
			error instanceof VectorSearchClientError
				? error
				: new VectorSearchClientError(
						error instanceof Error
							? error.message
							: 'Unknown error',
						undefined,
						false,
					);

		logger?.error('Failed to remove datapoints', {
			...logMeta,
			error: safeError.message,
			count: entryIds.length,
		});

		// Try individual removals
		for (const entry of entryIds) {
			try {
				await vectorSearchClient.removeDatapoints({
					indexResourceName: config.indexResourceName,
					datapointIds: [entry.datapointId],
				});
				await markEntryRemoved(prisma, entry.entryId);
				removed++;
			} catch {
				await markEntryFailed(
					prisma,
					entry.entryId,
					'REMOVE_FAILED',
					safeError.message,
				);
				failed++;
			}
		}
	}

	logger?.info('Datapoint removal completed', {
		...logMeta,
		removed,
		failed,
	});

	return { removed, failed };
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function chunkArray<T>(array: T[], size: number): T[][] {
	const chunks: T[][] = [];
	for (let i = 0; i < array.length; i += size) {
		chunks.push(array.slice(i, i + size));
	}
	return chunks;
}

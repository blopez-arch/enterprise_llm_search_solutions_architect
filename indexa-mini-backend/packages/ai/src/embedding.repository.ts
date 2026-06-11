/**
 * Embedding repository — DB operations for embedding cache, metadata, and batch tracking.
 * Uses thin Prisma interfaces following existing patterns in packages/ai.
 */

import { createHash } from 'node:crypto';
import { buildActiveEntryWhere } from './vector-index.repository.js';

// ─── Prisma Interface ─────────────────────────────────────────────────────────

export interface EmbeddingPrismaClient {
	semanticChunk: {
		findMany(args: {
			where: Record<string, unknown>;
			select: Record<string, boolean>;
			take?: number;
			skip?: number;
			orderBy?: Record<string, unknown> | Array<Record<string, unknown>>;
		}): Promise<ReadyChunkRow[]>;
	};
	embeddingCacheEntry: {
		findUnique(args: {
			where: Record<string, unknown>;
			select?: Record<string, boolean>;
		}): Promise<CacheEntryRow | null>;
		create(args: { data: Record<string, unknown> }): Promise<unknown>;
		update(args: {
			where: Record<string, unknown>;
			data: Record<string, unknown>;
		}): Promise<unknown>;
	};
	chunkEmbedding: {
		create(args: {
			data: Record<string, unknown>;
		}): Promise<{ embeddingId: string }>;
		findFirst(args: {
			where: Record<string, unknown>;
			select: Record<string, boolean>;
		}): Promise<{ embeddingId: string } | null>;
	};
	embeddingBatchRun: {
		create(args: {
			data: Record<string, unknown>;
		}): Promise<{ embeddingBatchRunId: string }>;
		update(args: {
			where: Record<string, unknown>;
			data: Record<string, unknown>;
		}): Promise<unknown>;
	};
	embeddingModel: {
		findFirst(args: {
			where: Record<string, unknown>;
			select?: Record<string, boolean>;
		}): Promise<{ embeddingModelId: string } | null>;
	};
}

export interface ReadyChunkVectorIndexPrismaClient extends EmbeddingPrismaClient {
	vectorIndexEntry: {
		findFirst(args: {
			where: Record<string, unknown>;
			select?: Record<string, boolean>;
		}): Promise<{ vectorIndexEntryId: string } | null>;
	};
}

export interface ReadyChunkSelectionMetrics {
	readonly candidateChunks: number;
	readonly excludedAlreadyIndexedBeforeBatch: number;
	readonly selectedForEmbeddingOrIndexing: number;
	readonly batchSize: number;
}

export interface ReadyChunkSelectionResult {
	readonly chunks: ReadyChunkRow[];
	readonly metrics: ReadyChunkSelectionMetrics;
}

// ─── Row Types ────────────────────────────────────────────────────────────────

export interface ReadyChunkRow {
	chunkId: string;
	documentId: string;
	contentHash: string | null;
	tokenCount: number | null;
	text: string;
}

export interface CacheEntryRow {
	embeddingCacheEntryId: string;
	cacheKey: string;
	chunkId: string;
	embeddingModelId: string;
	contentHash: string;
	rulesVersion: string | null;
	status: string;
}

// ─── Cache Key Computation ────────────────────────────────────────────────────

/**
 * Compute deterministic cache key from chunk identity + model config.
 * Format: sha256(chunkId|contentHash|model|dimensions|rulesVersion)
 */
export function computeCacheKey(params: {
	chunkId: string;
	contentHash: string;
	model: string;
	dimensions: number;
	rulesVersion?: string;
}): string {
	const input = [
		params.chunkId,
		params.contentHash,
		params.model,
		String(params.dimensions),
		params.rulesVersion ?? '',
	].join('|');
	return createHash('sha256').update(input, 'utf8').digest('hex');
}

// ─── Repository Functions ─────────────────────────────────────────────────────

/**
 * Fetch chunks marked readyForEmbedding with status=active, up to `limit`.
 */
export async function fetchReadyChunks(
	prisma: EmbeddingPrismaClient,
	limit: number,
): Promise<ReadyChunkRow[]> {
	return prisma.semanticChunk.findMany({
		where: {
			readyForEmbedding: true,
			status: 'active',
		},
		select: {
			chunkId: true,
			documentId: true,
			contentHash: true,
			tokenCount: true,
			text: true,
		},
		take: limit,
	});
}

/**
 * Fetch ready chunks that still need indexing for a specific vector index.
 * Paginates beyond the batch size so already-indexed chunks cannot consume the batch.
 */
export async function fetchReadyChunksForVectorIndex(
	prisma: ReadyChunkVectorIndexPrismaClient,
	params: {
		readonly limit: number;
		readonly vectorIndexId: string;
		readonly pageSize?: number;
	},
): Promise<ReadyChunkSelectionResult> {
	const selected: ReadyChunkRow[] = [];
	const batchSize = params.limit;
	const pageSize = Math.max(
		params.pageSize ?? params.limit,
		params.limit,
		100,
	);
	let candidateChunks = 0;
	let excludedAlreadyIndexedBeforeBatch = 0;
	let skip = 0;

	while (selected.length < params.limit) {
		const candidates = await prisma.semanticChunk.findMany({
			where: {
				readyForEmbedding: true,
				status: 'active',
			},
			select: {
				chunkId: true,
				documentId: true,
				contentHash: true,
				tokenCount: true,
				text: true,
			},
			take: pageSize,
			skip,
			orderBy: [{ createdAt: 'asc' }, { chunkId: 'asc' }],
		});

		if (candidates.length === 0) {
			break;
		}

		candidateChunks += candidates.length;

		for (const chunk of candidates) {
			const activeEntry = await prisma.vectorIndexEntry.findFirst({
				where: buildActiveEntryWhere(
					chunk.chunkId,
					params.vectorIndexId,
					chunk.contentHash ?? undefined,
				),
				select: { vectorIndexEntryId: true },
			});

			if (activeEntry) {
				excludedAlreadyIndexedBeforeBatch++;
				continue;
			}

			selected.push(chunk);
			if (selected.length >= params.limit) {
				break;
			}
		}

		if (candidates.length < pageSize) {
			break;
		}
		skip += candidates.length;
	}

	return {
		chunks: selected,
		metrics: {
			candidateChunks,
			excludedAlreadyIndexedBeforeBatch,
			selectedForEmbeddingOrIndexing: selected.length,
			batchSize,
		},
	};
}

/**
 * Look up a cache entry by computed cache key.
 * Returns null if not found or status is not 'valid'.
 */
export async function lookupCacheEntry(
	prisma: EmbeddingPrismaClient,
	cacheKey: string,
): Promise<CacheEntryRow | null> {
	const entry = await prisma.embeddingCacheEntry.findUnique({
		where: { cacheKey },
	});
	if (!entry || entry.status !== 'valid') return null;
	return entry;
}

/**
 * Invalidate (mark stale) an existing cache entry.
 */
export async function invalidateCacheEntry(
	prisma: EmbeddingPrismaClient,
	cacheKey: string,
	reason: string,
): Promise<void> {
	await prisma.embeddingCacheEntry.update({
		where: { cacheKey },
		data: {
			status: 'stale',
			invalidationReason: reason,
		},
	});
}

/**
 * Create a new cache entry for a successfully generated embedding.
 */
export async function createCacheEntry(
	prisma: EmbeddingPrismaClient,
	params: {
		cacheKey: string;
		chunkId: string;
		embeddingModelId: string;
		contentHash: string;
		rulesVersion?: string;
		vectorHash?: string;
	},
): Promise<void> {
	await prisma.embeddingCacheEntry.create({
		data: {
			cacheKey: params.cacheKey,
			chunkId: params.chunkId,
			embeddingModelId: params.embeddingModelId,
			contentHash: params.contentHash,
			rulesVersion: params.rulesVersion ?? null,
			vectorHash: params.vectorHash ?? null,
			status: 'valid',
		},
	});
}

/**
 * Persist a ChunkEmbedding metadata record (no actual vector stored).
 */
export async function persistChunkEmbeddingMetadata(
	prisma: EmbeddingPrismaClient,
	params: {
		chunkId: string;
		embeddingModelId: string;
		cacheEntryId?: string;
		embeddingBatchRunId?: string;
		dimension: number;
		tokenCount?: number;
		contentHash?: string;
	},
): Promise<string> {
	const result = await prisma.chunkEmbedding.create({
		data: {
			chunkId: params.chunkId,
			embeddingModelId: params.embeddingModelId,
			cacheEntryId: params.cacheEntryId ?? null,
			embeddingBatchRunId: params.embeddingBatchRunId ?? null,
			dimension: params.dimension,
			tokenCount: params.tokenCount ?? null,
			contentHash: params.contentHash ?? null,
			status: 'active',
		},
	});
	return result.embeddingId;
}

/**
 * Find an existing active ChunkEmbedding for a chunk+model combination.
 */
export async function findExistingEmbedding(
	prisma: EmbeddingPrismaClient,
	chunkId: string,
	embeddingModelId: string,
): Promise<string | null> {
	const result = await prisma.chunkEmbedding.findFirst({
		where: {
			chunkId,
			embeddingModelId,
			status: 'active',
		},
		select: { embeddingId: true },
	});
	return result?.embeddingId ?? null;
}

/**
 * Create an EmbeddingBatchRun record at the start of a batch.
 */
export async function createBatchRun(
	prisma: EmbeddingPrismaClient,
	params: {
		embeddingModelId: string;
		jobRunId?: string;
		batchKey?: string;
		chunkCount: number;
	},
): Promise<string> {
	const result = await prisma.embeddingBatchRun.create({
		data: {
			embeddingModelId: params.embeddingModelId,
			jobRunId: params.jobRunId ?? null,
			batchKey: params.batchKey ?? null,
			chunkCount: params.chunkCount,
			status: 'running',
			startedAt: new Date(),
		},
	});
	return result.embeddingBatchRunId;
}

/**
 * Finalize an EmbeddingBatchRun with results.
 */
export async function finalizeBatchRun(
	prisma: EmbeddingPrismaClient,
	batchRunId: string,
	params: {
		status: 'completed' | 'failed';
		tokenCount: number;
		costEstimate?: number;
	},
): Promise<void> {
	await prisma.embeddingBatchRun.update({
		where: { embeddingBatchRunId: batchRunId },
		data: {
			status: params.status,
			tokenCount: params.tokenCount,
			costEstimate: params.costEstimate ?? null,
			finishedAt: new Date(),
		},
	});
}

/**
 * Resolve the embeddingModelId for a given model name + dimension.
 */
export async function resolveEmbeddingModelId(
	prisma: EmbeddingPrismaClient,
	modelName: string,
	dimension: number,
): Promise<string | null> {
	const result = await prisma.embeddingModel.findFirst({
		where: {
			modelName,
			dimension,
			status: 'active',
		},
		select: { embeddingModelId: true },
	});
	return result?.embeddingModelId ?? null;
}

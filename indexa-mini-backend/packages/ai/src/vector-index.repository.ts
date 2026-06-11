/**
 * Vector index repository — DB operations for sync state tracking.
 * Uses thin Prisma interfaces following existing patterns in packages/ai.
 * Does NOT persist embedding vectors (number[]) to PostgreSQL.
 */

// ─── Prisma Interface ─────────────────────────────────────────────────────────

export interface VectorIndexPrismaClient {
	vectorIndex: {
		findFirst(args: {
			where: Record<string, unknown>;
			select?: Record<string, boolean>;
		}): Promise<{ vectorIndexId: string } | null>;
	};
	vectorIndexEntry: {
		findFirst(args: {
			where: Record<string, unknown>;
			select?: Record<string, boolean>;
		}): Promise<VectorIndexEntryRow | null>;
		findMany(args: {
			where: Record<string, unknown>;
			select?: Record<string, boolean>;
			take?: number;
		}): Promise<VectorIndexEntryRow[]>;
		create(args: {
			data: Record<string, unknown>;
		}): Promise<{ vectorIndexEntryId: string }>;
		update(args: {
			where: Record<string, unknown>;
			data: Record<string, unknown>;
		}): Promise<unknown>;
		updateMany(args: {
			where: Record<string, unknown>;
			data: Record<string, unknown>;
		}): Promise<{ count: number }>;
	};
	indexingRun: {
		create(args: {
			data: Record<string, unknown>;
		}): Promise<{ indexingRunId: string }>;
		update(args: {
			where: Record<string, unknown>;
			data: Record<string, unknown>;
		}): Promise<unknown>;
	};
}

// ─── Row Types ────────────────────────────────────────────────────────────────

export interface VectorIndexEntryRow {
	vectorIndexEntryId: string;
	vectorIndexId: string;
	embeddingId: string;
	chunkId: string;
	documentId: string;
	externalVectorId: string | null;
	contentHash: string | null;
	driveFileId: string | null;
	status: string;
	indexedAt: Date | null;
	removedAt: Date | null;
	staleAt: Date | null;
	lastSyncedAt: Date | null;
	attemptCount: number;
}

// ─── Repository Functions ─────────────────────────────────────────────────────

/**
 * Resolve a VectorIndex record by index name.
 */
export async function resolveVectorIndex(
	prisma: VectorIndexPrismaClient,
	indexName: string,
): Promise<string | null> {
	const result = await prisma.vectorIndex.findFirst({
		where: { indexName, status: 'active' },
		select: { vectorIndexId: true },
	});
	return result?.vectorIndexId ?? null;
}

/**
 * Find an active (indexed) entry for a chunk in a specific vector index.
 */
export function buildActiveEntryWhere(
	chunkId: string,
	vectorIndexId: string,
	contentHash?: string,
): Record<string, unknown> {
	const where: Record<string, unknown> = {
		chunkId,
		vectorIndexId,
		status: 'indexed',
	};
	if (contentHash) {
		where.chunkEmbedding = { is: { contentHash } };
	}
	return where;
}

export async function findActiveEntry(
	prisma: VectorIndexPrismaClient,
	chunkId: string,
	vectorIndexId: string,
	contentHash?: string,
): Promise<VectorIndexEntryRow | null> {
	return prisma.vectorIndexEntry.findFirst({
		where: buildActiveEntryWhere(chunkId, vectorIndexId, contentHash),
	});
}

/**
 * Create a pending entry before upsert attempt.
 */
export async function createPendingEntry(
	prisma: VectorIndexPrismaClient,
	params: {
		vectorIndexId: string;
		embeddingId: string;
		chunkId: string;
		documentId: string;
		externalVectorId: string;
		contentHash: string;
		driveFileId?: string;
		metadataJson?: unknown;
	},
): Promise<string> {
	const result = await prisma.vectorIndexEntry.create({
		data: {
			vectorIndexId: params.vectorIndexId,
			embeddingId: params.embeddingId,
			chunkId: params.chunkId,
			documentId: params.documentId,
			externalVectorId: params.externalVectorId,
			contentHash: params.contentHash,
			driveFileId: params.driveFileId ?? null,
			metadataJson: params.metadataJson ?? null,
			status: 'pending',
			attemptCount: 1,
		},
	});
	return result.vectorIndexEntryId;
}

/**
 * Mark an entry as successfully indexed.
 */
export async function markEntryIndexed(
	prisma: VectorIndexPrismaClient,
	entryId: string,
	latencyMs: number,
): Promise<void> {
	await prisma.vectorIndexEntry.update({
		where: { vectorIndexEntryId: entryId },
		data: {
			status: 'indexed',
			indexedAt: new Date(),
			lastSyncedAt: new Date(),
			latencyMs,
			lastErrorCode: null,
			lastErrorMessage: null,
		},
	});
}

/**
 * Mark an entry as failed with error details.
 */
export async function markEntryFailed(
	prisma: VectorIndexPrismaClient,
	entryId: string,
	errorCode: string,
	errorMessage: string,
): Promise<void> {
	// Sanitize error message (max 500 chars, no stack traces)
	const sanitizedMessage = errorMessage
		.replace(/\n\s+at .+/g, '')
		.slice(0, 500);

	await prisma.vectorIndexEntry.update({
		where: { vectorIndexEntryId: entryId },
		data: {
			status: 'failed',
			lastErrorCode: errorCode,
			lastErrorMessage: sanitizedMessage,
		},
	});
}

/**
 * Mark entries as stale when their contentHash no longer matches.
 */
export async function markEntriesStale(
	prisma: VectorIndexPrismaClient,
	chunkIds: string[],
	vectorIndexId: string,
): Promise<number> {
	if (chunkIds.length === 0) return 0;
	const result = await prisma.vectorIndexEntry.updateMany({
		where: {
			chunkId: { in: chunkIds },
			vectorIndexId,
			status: 'indexed',
		},
		data: {
			status: 'stale',
			staleAt: new Date(),
		},
	});
	return result.count;
}

/**
 * Mark an entry as removed (datapoint removed from Vector Search).
 */
export async function markEntryRemoved(
	prisma: VectorIndexPrismaClient,
	entryId: string,
): Promise<void> {
	await prisma.vectorIndexEntry.update({
		where: { vectorIndexEntryId: entryId },
		data: {
			status: 'removed',
			removedAt: new Date(),
		},
	});
}

/**
 * Find entries that have active status but belong to non-searchable documents.
 * These need their datapoints removed from Vector Search.
 */
export async function findRemovableEntries(
	prisma: VectorIndexPrismaClient,
	vectorIndexId: string,
	limit: number,
): Promise<VectorIndexEntryRow[]> {
	// Entries in 'indexed' or 'stale' status — the service will cross-check
	// document searchability externally since Prisma thin interface limits joins.
	return prisma.vectorIndexEntry.findMany({
		where: {
			vectorIndexId,
			status: { in: ['indexed', 'stale'] },
		},
		take: limit,
	});
}

/**
 * Find stale entries that need reindexing.
 */
export async function findStaleEntries(
	prisma: VectorIndexPrismaClient,
	vectorIndexId: string,
	limit: number,
): Promise<VectorIndexEntryRow[]> {
	return prisma.vectorIndexEntry.findMany({
		where: {
			vectorIndexId,
			status: 'stale',
		},
		take: limit,
	});
}

/**
 * Create an IndexingRun record at the start of a sync batch.
 */
export async function createIndexingRun(
	prisma: VectorIndexPrismaClient,
	params: {
		vectorIndexId: string;
		jobRunId?: string;
		batchKey?: string;
	},
): Promise<string> {
	const result = await prisma.indexingRun.create({
		data: {
			vectorIndexId: params.vectorIndexId,
			jobRunId: params.jobRunId ?? null,
			batchKey: params.batchKey ?? null,
			status: 'running',
			startedAt: new Date(),
		},
	});
	return result.indexingRunId;
}

/**
 * Finalize an IndexingRun with result counts.
 */
export async function finalizeIndexingRun(
	prisma: VectorIndexPrismaClient,
	runId: string,
	counts: {
		entriesAttempted: number;
		entriesIndexed: number;
		entriesFailed: number;
		status: 'completed' | 'failed';
	},
): Promise<void> {
	await prisma.indexingRun.update({
		where: { indexingRunId: runId },
		data: {
			status: counts.status,
			entriesAttempted: counts.entriesAttempted,
			entriesIndexed: counts.entriesIndexed,
			entriesFailed: counts.entriesFailed,
			finishedAt: new Date(),
		},
	});
}

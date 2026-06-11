import { describe, it, expect, vi } from 'vitest';
import {
	fetchReadyChunksForVectorIndex,
	type ReadyChunkRow,
	type ReadyChunkVectorIndexPrismaClient,
} from '../src/embedding.repository.js';
import type { EmbeddingResult } from '../src/embedding.service.js';
import type { VectorIndexConfig } from '../src/vector-index.config.js';
import { syncToVectorIndex } from '../src/vector-index.service.js';
import type { VectorSearchClientInterface } from '../src/vector-search-client.js';
import {
	findActiveEntry,
	type VectorIndexPrismaClient,
} from '../src/vector-index.repository.js';
import * as ai from '../src/index.js';

describe('packages/ai/src/index.ts exports', () => {
	it('exports embedding config loader', () => {
		expect(ai.loadEmbeddingConfig).toBeTypeOf('function');
	});

	it('exports VertexEmbeddingClient class', () => {
		expect(ai.VertexEmbeddingClient).toBeTypeOf('function');
	});

	it('exports createVertexEmbeddingClient factory', () => {
		expect(ai.createVertexEmbeddingClient).toBeTypeOf('function');
	});

	it('exports withRetry utility', () => {
		expect(ai.withRetry).toBeTypeOf('function');
	});

	it('exports isRetryableError utility', () => {
		expect(ai.isRetryableError).toBeTypeOf('function');
	});

	it('exports EmbeddingClientError class', () => {
		expect(ai.EmbeddingClientError).toBeTypeOf('function');
	});

	it('exports embedding repository functions', () => {
		expect(ai.computeCacheKey).toBeTypeOf('function');
		expect(ai.fetchReadyChunks).toBeTypeOf('function');
		expect(ai.lookupCacheEntry).toBeTypeOf('function');
		expect(ai.createCacheEntry).toBeTypeOf('function');
		expect(ai.invalidateCacheEntry).toBeTypeOf('function');
		expect(ai.persistChunkEmbeddingMetadata).toBeTypeOf('function');
		expect(ai.findExistingEmbedding).toBeTypeOf('function');
		expect(ai.createBatchRun).toBeTypeOf('function');
		expect(ai.finalizeBatchRun).toBeTypeOf('function');
		expect(ai.resolveEmbeddingModelId).toBeTypeOf('function');
	});

	it('exports generateEmbeddings service function', () => {
		expect(ai.generateEmbeddings).toBeTypeOf('function');
	});

	it('exports chunking functions (pre-existing)', () => {
		expect(ai.chunkDocument).toBeTypeOf('function');
		expect(ai.splitText).toBeTypeOf('function');
		expect(ai.computeContentHash).toBeTypeOf('function');
	});
});

describe('findActiveEntry', () => {
	function createVectorIndexPrisma(): VectorIndexPrismaClient {
		return {
			vectorIndex: {
				findFirst: vi.fn().mockResolvedValue(null),
			},
			vectorIndexEntry: {
				findFirst: vi.fn().mockResolvedValue(null),
				findMany: vi.fn().mockResolvedValue([]),
				create: vi
					.fn()
					.mockResolvedValue({ vectorIndexEntryId: 'entry-1' }),
				update: vi.fn().mockResolvedValue({}),
				updateMany: vi.fn().mockResolvedValue({ count: 0 }),
			},
			indexingRun: {
				create: vi.fn().mockResolvedValue({ indexingRunId: 'run-1' }),
				update: vi.fn().mockResolvedValue({}),
			},
		};
	}

	function getFindFirstWhere(
		prisma: VectorIndexPrismaClient,
	): Record<string, unknown> {
		const findFirst = prisma.vectorIndexEntry.findFirst as ReturnType<
			typeof vi.fn
		>;
		const firstCall = findFirst.mock.calls[0][0] as {
			where: Record<string, unknown>;
		};
		return firstCall.where;
	}

	it('uses a chunkEmbedding relation filter when contentHash is defined', async () => {
		const prisma = createVectorIndexPrisma();

		await findActiveEntry(prisma, 'chunk-1', 'index-1', 'hash-abc');

		expect(getFindFirstWhere(prisma)).toEqual({
			chunkId: 'chunk-1',
			vectorIndexId: 'index-1',
			status: 'indexed',
			chunkEmbedding: { is: { contentHash: 'hash-abc' } },
		});
	});

	it('does not add a hash filter when contentHash is undefined', async () => {
		const prisma = createVectorIndexPrisma();

		await findActiveEntry(prisma, 'chunk-1', 'index-1');

		const where = getFindFirstWhere(prisma);
		expect(where).toEqual({
			chunkId: 'chunk-1',
			vectorIndexId: 'index-1',
			status: 'indexed',
		});
		expect(where).not.toHaveProperty('chunk');
	});

	it('does not use contentHash as a direct VectorIndexEntry field', async () => {
		const prisma = createVectorIndexPrisma();

		await findActiveEntry(prisma, 'chunk-1', 'index-1', 'hash-abc');

		expect(getFindFirstWhere(prisma)).not.toHaveProperty('contentHash');
	});
});

describe('syncToVectorIndex indexable embedding statuses', () => {
	const vectorConfig: VectorIndexConfig = {
		projectId: 'project-1',
		location: 'us-central1',
		indexId: 'index-resource-id',
		indexResourceName: 'projects/project-1/locations/us-central1/indexes/1',
		indexEndpointId: 'endpoint-1',
		indexEndpointResourceName:
			'projects/project-1/locations/us-central1/indexEndpoints/1',
		deployedIndexId: 'deployed-1',
		indexUpdateMethod: 'STREAM_UPDATE',
		distanceMeasureType: 'DOT_PRODUCT_DISTANCE',
		batchSize: 10,
		maxChunks: 0,
		dryRun: false,
	};

	function createVectorSyncPrisma(
		activeEntry: unknown = null,
	): VectorIndexPrismaClient {
		return {
			vectorIndex: {
				findFirst: vi
					.fn()
					.mockResolvedValue({ vectorIndexId: 'vector-index-1' }),
			},
			vectorIndexEntry: {
				findFirst: vi.fn().mockResolvedValue(activeEntry),
				findMany: vi.fn().mockResolvedValue([]),
				create: vi
					.fn()
					.mockResolvedValue({ vectorIndexEntryId: 'entry-1' }),
				update: vi.fn().mockResolvedValue({}),
				updateMany: vi.fn().mockResolvedValue({ count: 0 }),
			},
			indexingRun: {
				create: vi.fn().mockResolvedValue({ indexingRunId: 'run-1' }),
				update: vi.fn().mockResolvedValue({}),
			},
		};
	}

	function createVectorSearchClient(): VectorSearchClientInterface {
		return {
			upsertDatapoints: vi.fn().mockResolvedValue(undefined),
			removeDatapoints: vi.fn().mockResolvedValue(undefined),
		};
	}

	function makeEmbeddingResult(
		status: 'generated' | 'cached',
		overrides: Partial<EmbeddingResult> = {},
	): EmbeddingResult {
		return {
			chunkId: 'chunk-1',
			documentId: 'doc-1',
			contentHash: 'hash-abc',
			model: 'gemini-embedding-001',
			dimensions: 2,
			embedding: [0.1, 0.2],
			metadataRecordId: 'embedding-1',
			status,
			...overrides,
		};
	}

	it('indexes a generated embedding', async () => {
		const prisma = createVectorSyncPrisma();
		const vectorSearchClient = createVectorSearchClient();

		const result = await syncToVectorIndex(
			{ prisma, vectorSearchClient, config: vectorConfig },
			[makeEmbeddingResult('generated')],
			new Map([['chunk-1', { documentId: 'doc-1', chunkId: 'chunk-1' }]]),
		);

		expect(result.indexed).toBe(1);
		expect(result.skippedAlreadyIndexed).toBe(0);
		expect(vectorSearchClient.upsertDatapoints).toHaveBeenCalledWith({
			indexResourceName: vectorConfig.indexResourceName,
			datapoints: [
				expect.objectContaining({
					datapointId: 'chunk-1',
					featureVector: [0.1, 0.2],
				}),
			],
		});
	});

	it('indexes a cached embedding when no indexed vector entry exists', async () => {
		const prisma = createVectorSyncPrisma();
		const vectorSearchClient = createVectorSearchClient();

		const result = await syncToVectorIndex(
			{ prisma, vectorSearchClient, config: vectorConfig },
			[makeEmbeddingResult('cached')],
			new Map([['chunk-1', { documentId: 'doc-1', chunkId: 'chunk-1' }]]),
		);

		expect(result.indexed).toBe(1);
		expect(result.skippedAlreadyIndexed).toBe(0);
		expect(vectorSearchClient.upsertDatapoints).toHaveBeenCalledTimes(1);
		expect(prisma.vectorIndexEntry.create).toHaveBeenCalledWith({
			data: expect.objectContaining({
				chunkId: 'chunk-1',
				embeddingId: 'embedding-1',
				contentHash: 'hash-abc',
				status: 'pending',
			}),
		});
	});

	it('skips a cached embedding when an indexed vector entry already exists', async () => {
		const prisma = createVectorSyncPrisma({
			vectorIndexEntryId: 'entry-existing',
			vectorIndexId: 'vector-index-1',
			embeddingId: 'embedding-1',
			chunkId: 'chunk-1',
			documentId: 'doc-1',
			externalVectorId: 'chunk-1',
			contentHash: 'hash-abc',
			driveFileId: null,
			status: 'indexed',
			indexedAt: new Date(),
			removedAt: null,
			staleAt: null,
			lastSyncedAt: new Date(),
			attemptCount: 1,
		});
		const vectorSearchClient = createVectorSearchClient();

		const result = await syncToVectorIndex(
			{ prisma, vectorSearchClient, config: vectorConfig },
			[makeEmbeddingResult('cached')],
			new Map([['chunk-1', { documentId: 'doc-1', chunkId: 'chunk-1' }]]),
		);

		expect(result.indexed).toBe(0);
		expect(result.skippedAlreadyIndexed).toBe(1);
		expect(vectorSearchClient.upsertDatapoints).not.toHaveBeenCalled();
		expect(prisma.vectorIndexEntry.create).not.toHaveBeenCalled();
	});
});

describe('fetchReadyChunksForVectorIndex', () => {
	function makeReadyChunks(count: number): ReadyChunkRow[] {
		return Array.from({ length: count }, (_, index) => {
			const ordinal = index + 1;
			return {
				chunkId: `chunk-${String(ordinal).padStart(3, '0')}`,
				documentId: 'doc-1',
				contentHash: `hash-${ordinal}`,
				tokenCount: 10,
				text: `Chunk ${ordinal}`,
			};
		});
	}

	function createSelectorPrisma(
		chunks: ReadyChunkRow[],
		isAlreadyIndexed: (chunkId: string, contentHash?: string) => boolean,
	): ReadyChunkVectorIndexPrismaClient {
		return {
			semanticChunk: {
				findMany: vi
					.fn()
					.mockImplementation(
						(args: { skip?: number; take?: number }) => {
							const skip = args.skip ?? 0;
							const take = args.take ?? chunks.length;
							return Promise.resolve(
								chunks.slice(skip, skip + take),
							);
						},
					),
			},
			embeddingCacheEntry: {
				findUnique: vi.fn().mockResolvedValue({
					embeddingCacheEntryId: 'cache-1',
					cacheKey: 'cache-key',
					chunkId: 'chunk-001',
					embeddingModelId: 'model-1',
					contentHash: 'hash-1',
					rulesVersion: null,
					status: 'valid',
				}),
				create: vi.fn().mockResolvedValue({}),
				update: vi.fn().mockResolvedValue({}),
			},
			chunkEmbedding: {
				create: vi
					.fn()
					.mockResolvedValue({ embeddingId: 'embedding-1' }),
				findFirst: vi.fn().mockResolvedValue(null),
			},
			embeddingBatchRun: {
				create: vi
					.fn()
					.mockResolvedValue({ embeddingBatchRunId: 'batch-1' }),
				update: vi.fn().mockResolvedValue({}),
			},
			embeddingModel: {
				findFirst: vi
					.fn()
					.mockResolvedValue({ embeddingModelId: 'model-1' }),
			},
			vectorIndexEntry: {
				findFirst: vi
					.fn()
					.mockImplementation(
						(args: { where: Record<string, unknown> }) => {
							const relation = args.where.chunkEmbedding as
								| { is?: { contentHash?: string } }
								| undefined;
							const contentHash = relation?.is?.contentHash;
							const chunkId = String(args.where.chunkId);
							return Promise.resolve(
								isAlreadyIndexed(chunkId, contentHash)
									? { vectorIndexEntryId: `entry-${chunkId}` }
									: null,
							);
						},
					),
			},
		};
	}

	it('returns 27 pending chunks when 127 are ready and the first 100 are already indexed', async () => {
		const chunks = makeReadyChunks(127);
		const indexed = new Set(
			chunks
				.slice(0, 100)
				.map((chunk) => `${chunk.chunkId}:${chunk.contentHash}`),
		);
		const prisma = createSelectorPrisma(chunks, (chunkId, contentHash) =>
			indexed.has(`${chunkId}:${contentHash}`),
		);

		const result = await fetchReadyChunksForVectorIndex(prisma, {
			limit: 100,
			pageSize: 100,
			vectorIndexId: 'vector-index-1',
		});

		expect(result.chunks).toHaveLength(27);
		expect(result.chunks[0].chunkId).toBe('chunk-101');
		expect(result.chunks[26].chunkId).toBe('chunk-127');
		expect(result.metrics).toEqual({
			candidateChunks: 127,
			excludedAlreadyIndexedBeforeBatch: 100,
			selectedForEmbeddingOrIndexing: 27,
			batchSize: 100,
		});
	});

	it('returns 0 when all ready chunks are already indexed', async () => {
		const chunks = makeReadyChunks(127);
		const prisma = createSelectorPrisma(chunks, () => true);

		const result = await fetchReadyChunksForVectorIndex(prisma, {
			limit: 100,
			pageSize: 100,
			vectorIndexId: 'vector-index-1',
		});

		expect(result.chunks).toHaveLength(0);
		expect(result.metrics).toEqual({
			candidateChunks: 127,
			excludedAlreadyIndexedBeforeBatch: 127,
			selectedForEmbeddingOrIndexing: 0,
			batchSize: 100,
		});
	});

	it('selects a chunk with cached embedding metadata but no vector index entry', async () => {
		const [chunk] = makeReadyChunks(1);
		const prisma = createSelectorPrisma([chunk], () => false);

		const result = await fetchReadyChunksForVectorIndex(prisma, {
			limit: 100,
			vectorIndexId: 'vector-index-1',
		});

		expect(result.chunks).toEqual([chunk]);
		expect(result.metrics.selectedForEmbeddingOrIndexing).toBe(1);
	});

	it('excludes a chunk with an indexed vector entry for the same contentHash', async () => {
		const [chunk] = makeReadyChunks(1);
		const prisma = createSelectorPrisma(
			[chunk],
			(chunkId, contentHash) =>
				chunkId === chunk.chunkId && contentHash === chunk.contentHash,
		);

		const result = await fetchReadyChunksForVectorIndex(prisma, {
			limit: 100,
			vectorIndexId: 'vector-index-1',
		});

		expect(result.chunks).toHaveLength(0);
		expect(prisma.vectorIndexEntry.findFirst).toHaveBeenCalledWith({
			where: {
				chunkId: chunk.chunkId,
				vectorIndexId: 'vector-index-1',
				status: 'indexed',
				chunkEmbedding: { is: { contentHash: chunk.contentHash } },
			},
			select: { vectorIndexEntryId: true },
		});
		expect(
			(prisma.vectorIndexEntry.findFirst as ReturnType<typeof vi.fn>).mock
				.calls[0][0].where,
		).not.toHaveProperty('contentHash');
	});
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateEmbeddings } from '../src/embedding.service.js';
import type { EmbeddingServiceDeps } from '../src/embedding.service.js';
import type { EmbeddingConfig } from '../src/embedding.config.js';
import type { VertexEmbeddingClientInterface } from '../src/vertex-embedding-client.js';
import { EmbeddingClientError } from '../src/vertex-embedding-client.js';
import type { EmbeddingPrismaClient } from '../src/embedding.repository.js';

// ─── Test Helpers ─────────────────────────────────────────────────────────────

const TEST_CONFIG: EmbeddingConfig = {
	projectId: 'test-project',
	location: 'us-central1',
	model: 'gemini-embedding-001',
	dimensions: 3072,
	batchSize: 100,
	maxRetries: 3,
	retryDelayMs: 100,
	timeoutMs: 5000,
};

function makeVector(dim: number): number[] {
	return Array.from({ length: dim }, (_, i) => i * 0.001);
}

function createMockPrisma(
	chunks: Array<{
		chunkId: string;
		documentId: string;
		contentHash: string;
		tokenCount: number;
		text: string;
	}> = [],
): EmbeddingPrismaClient {
	return {
		semanticChunk: {
			findMany: vi.fn().mockResolvedValue(chunks),
		},
		embeddingCacheEntry: {
			findUnique: vi.fn().mockResolvedValue(null),
			create: vi.fn().mockResolvedValue({}),
			update: vi.fn().mockResolvedValue({}),
		},
		chunkEmbedding: {
			create: vi.fn().mockResolvedValue({ embeddingId: 'emb-001' }),
			findFirst: vi.fn().mockResolvedValue(null),
		},
		embeddingBatchRun: {
			create: vi
				.fn()
				.mockResolvedValue({ embeddingBatchRunId: 'batch-001' }),
			update: vi.fn().mockResolvedValue({}),
		},
		embeddingModel: {
			findFirst: vi
				.fn()
				.mockResolvedValue({ embeddingModelId: 'model-001' }),
		},
	};
}

function createMockClient(
	embeddings?: number[][],
): VertexEmbeddingClientInterface {
	return {
		generateEmbeddings: vi.fn().mockResolvedValue({
			embeddings: embeddings ?? [makeVector(3072)],
			totalTokens: 100,
		}),
	};
}

function createDeps(
	overrides?: Partial<EmbeddingServiceDeps>,
): EmbeddingServiceDeps {
	const chunks = [
		{
			chunkId: 'chunk-1',
			documentId: 'doc-1',
			contentHash: 'hash-abc',
			tokenCount: 50,
			text: 'Sample chunk text for embedding.',
		},
	];

	return {
		prisma: createMockPrisma(chunks),
		client: createMockClient(),
		config: TEST_CONFIG,
		logger: undefined,
		...overrides,
	};
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('generateEmbeddings', () => {
	it('1. generates embeddings for chunks with readyForEmbedding', async () => {
		const deps = createDeps();
		const result = await generateEmbeddings(deps);

		expect(result.results).toHaveLength(1);
		expect(result.results[0].status).toBe('generated');
		expect(result.results[0].chunkId).toBe('chunk-1');
		expect(result.results[0].documentId).toBe('doc-1');
		expect(deps.client.generateEmbeddings).toHaveBeenCalledTimes(1);
	});

	it('2. cache by hash avoids re-computation for unchanged chunks', async () => {
		const prisma = createMockPrisma([
			{
				chunkId: 'chunk-1',
				documentId: 'doc-1',
				contentHash: 'hash-abc',
				tokenCount: 50,
				text: 'Cached chunk text.',
			},
		]);

		// Simulate cache hit
		(
			prisma.embeddingCacheEntry.findUnique as ReturnType<typeof vi.fn>
		).mockResolvedValue({
			embeddingCacheEntryId: 'cache-001',
			cacheKey: 'some-key',
			chunkId: 'chunk-1',
			embeddingModelId: 'model-001',
			contentHash: 'hash-abc',
			rulesVersion: null,
			status: 'valid',
		});

		const client = createMockClient();
		const deps = createDeps({ prisma, client });
		const result = await generateEmbeddings(deps);

		expect(result.results).toHaveLength(1);
		expect(result.results[0].status).toBe('cached');
		expect(result.metrics.cacheHits).toBe(1);
		expect(result.metrics.generated).toBe(0);
		// Vertex AI should NOT be called for cached chunks
		expect(client.generateEmbeddings).not.toHaveBeenCalled();
	});

	it('3. validates expected dimension 3072', async () => {
		// Return wrong dimension
		const client = createMockClient([
			Array.from({ length: 768 }, () => 0.1),
		]);
		const deps = createDeps({ client });
		const result = await generateEmbeddings(deps);

		expect(result.results[0].status).toBe('failed');
		expect(result.results[0].error).toContain('Dimension mismatch');
		expect(result.results[0].error).toContain('3072');
		expect(result.results[0].error).toContain('768');
	});

	it('4. processes configurable batch sizes', async () => {
		const chunks = Array.from({ length: 5 }, (_, i) => ({
			chunkId: `chunk-${i}`,
			documentId: 'doc-1',
			contentHash: `hash-${i}`,
			tokenCount: 50,
			text: `Chunk text ${i}`,
		}));

		const vectors = chunks.map(() => makeVector(3072));
		const prisma = createMockPrisma(chunks);
		const client = createMockClient(vectors);

		const config = { ...TEST_CONFIG, batchSize: 5 };
		const deps = createDeps({ prisma, client, config });
		const result = await generateEmbeddings(deps);

		expect(result.results).toHaveLength(5);
		expect(result.metrics.totalChunks).toBe(5);
		expect(result.metrics.generated).toBe(5);
	});

	it('5. retryable errors use retry/backoff (tested via client mock)', async () => {
		const client: VertexEmbeddingClientInterface = {
			generateEmbeddings: vi
				.fn()
				.mockRejectedValueOnce(
					new EmbeddingClientError('rate limited', 429, true),
				)
				.mockResolvedValue({
					embeddings: [makeVector(3072)],
					totalTokens: 50,
				}),
		};

		// The client wrapper with retry is tested in vertex-embedding-client.spec.ts.
		// Here we verify the service handles EmbeddingClientError gracefully.
		// If the outer client (with retry baked in) still throws, service marks as failed.
		const failingClient: VertexEmbeddingClientInterface = {
			generateEmbeddings: vi
				.fn()
				.mockRejectedValue(
					new EmbeddingClientError(
						'rate limited after retries',
						429,
						true,
					),
				),
		};

		const deps = createDeps({ client: failingClient });
		const result = await generateEmbeddings(deps);

		expect(result.results[0].status).toBe('failed');
		expect(result.results[0].error).toContain('rate limited');
	});

	it('6. non-retryable errors mark chunk as failed', async () => {
		const client: VertexEmbeddingClientInterface = {
			generateEmbeddings: vi
				.fn()
				.mockRejectedValue(
					new EmbeddingClientError('invalid input', 400, false),
				),
		};

		const deps = createDeps({ client });
		const result = await generateEmbeddings(deps);

		expect(result.results[0].status).toBe('failed');
		expect(result.results[0].error).toContain('invalid input');
		expect(result.metrics.failed).toBe(1);
	});

	it('7. error in one chunk does not abort entire batch', async () => {
		const chunks = [
			{
				chunkId: 'chunk-ok',
				documentId: 'doc-1',
				contentHash: 'hash-ok',
				tokenCount: 50,
				text: 'Good chunk.',
			},
			{
				chunkId: 'chunk-bad',
				documentId: 'doc-1',
				contentHash: 'hash-bad',
				tokenCount: 50,
				text: 'Bad chunk.',
			},
		];

		// Return one valid and one with wrong dimension
		const client: VertexEmbeddingClientInterface = {
			generateEmbeddings: vi.fn().mockResolvedValue({
				embeddings: [makeVector(3072), makeVector(512)], // second has wrong dim
				totalTokens: 100,
			}),
		};

		const prisma = createMockPrisma(chunks);
		const deps = createDeps({ prisma, client });
		const result = await generateEmbeddings(deps);

		expect(result.results).toHaveLength(2);
		const ok = result.results.find((r) => r.chunkId === 'chunk-ok');
		const bad = result.results.find((r) => r.chunkId === 'chunk-bad');
		expect(ok?.status).toBe('generated');
		expect(bad?.status).toBe('failed');
		expect(bad?.error).toContain('Dimension mismatch');
	});

	it('8. never persists embedding arrays to PostgreSQL', async () => {
		const prisma = createMockPrisma([
			{
				chunkId: 'chunk-1',
				documentId: 'doc-1',
				contentHash: 'hash-abc',
				tokenCount: 50,
				text: 'Test chunk.',
			},
		]);

		const deps = createDeps({ prisma });
		await generateEmbeddings(deps);

		// Verify chunkEmbedding.create was called WITHOUT embedding array
		const createCall = (
			prisma.chunkEmbedding.create as ReturnType<typeof vi.fn>
		).mock.calls[0][0];
		expect(createCall.data).not.toHaveProperty('embedding');
		expect(createCall.data).not.toHaveProperty('vector');
		// Only metadata fields should be present
		expect(createCall.data).toHaveProperty('chunkId');
		expect(createCall.data).toHaveProperty('dimension');
		expect(createCall.data).toHaveProperty('contentHash');
	});

	it('9. output contract preserves embedding in-memory for PVTT-221', async () => {
		const deps = createDeps();
		const result = await generateEmbeddings(deps);

		const generated = result.results[0];
		expect(generated.status).toBe('generated');
		expect(generated.embedding).toHaveLength(3072);
		expect(generated.embedding[0]).toBeTypeOf('number');
		expect(generated.chunkId).toBe('chunk-1');
		expect(generated.documentId).toBe('doc-1');
		expect(generated.contentHash).toBe('hash-abc');
		expect(generated.model).toBe('gemini-embedding-001');
		expect(generated.dimensions).toBe(3072);
		expect(generated.metadataRecordId).toBeTruthy();
	});

	it('10. returns empty result when no chunks are ready', async () => {
		const prisma = createMockPrisma([]); // No chunks
		const deps = createDeps({ prisma });
		const result = await generateEmbeddings(deps);

		expect(result.results).toHaveLength(0);
		expect(result.metrics.totalChunks).toBe(0);
	});
});

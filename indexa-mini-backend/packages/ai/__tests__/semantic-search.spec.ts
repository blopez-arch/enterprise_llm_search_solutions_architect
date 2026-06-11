import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
	buildSemanticSearchRestricts,
	normalizeSemanticSearchInput,
	normalizeSemanticVectorNeighbors,
	semanticSearch,
} from '../src/semantic-search.service.js';
import { loadSemanticSearchConfig } from '../src/semantic-search.config.js';
import { VertexSemanticVectorSearchClient } from '../src/semantic-search-client.js';
import {
	SemanticSearchInputError,
	type SemanticSearchConfig,
	type SemanticVectorSearchClient,
} from '../src/semantic-search.types.js';
import type { VertexEmbeddingClientInterface } from '../src/vertex-embedding-client.js';

const findNeighborsMock = vi.hoisted(() => vi.fn());
const MatchServiceClientMock = vi.hoisted(() =>
	vi.fn(() => ({ findNeighbors: findNeighborsMock })),
);

vi.mock('@google-cloud/aiplatform', () => ({
	MatchServiceClient: MatchServiceClientMock,
}));

const config: SemanticSearchConfig = {
	projectId: 'project-1',
	location: 'us-central1',
	modelId: 'text-embedding-005',
	embeddingDimension: 768,
	indexEndpointId: 'endpoint-1',
	indexEndpointResourceName:
		'projects/project-1/locations/us-central1/indexEndpoints/endpoint-1',
	deployedIndexId: 'deployed-1',
	topKDefault: 20,
	topKMax: 100,
	timeoutMs: 4000,
};

function mockEmbeddingClient(
	embedding: number[] = [0.1, 0.2, 0.3],
): VertexEmbeddingClientInterface {
	return {
		generateEmbeddings: vi.fn().mockResolvedValue({
			embeddings: [embedding],
			totalTokens: 3,
		}),
	};
}

function mockVectorClient(): SemanticVectorSearchClient {
	return {
		findNeighbors: vi.fn().mockResolvedValue([
			{
				vectorId: 'vector-1',
				distance: 0.91,
				metadata: {
					chunkId: 'chunk-1',
					documentId: 'doc-1',
					driveFileId: 'drive-1',
					clientId: 'client-1',
				},
			},
		]),
	};
}

describe('loadSemanticSearchConfig', () => {
	it('loads aliases and defaults', () => {
		const loaded = loadSemanticSearchConfig({
			GCP_PROJECT_ID: 'project-1',
			GCP_LOCATION: 'us-central1',
			EMBEDDING_MODEL: 'text-embedding-005',
			EMBEDDING_DIMENSIONS: '768',
			INDEX_ENDPOINT_RESOURCE_NAME: 'endpoint-resource',
			INDEX_ENDPOINT_ID: 'endpoint-1',
			DEPLOYED_INDEX_ID: 'deployed-1',
		});

		expect(loaded).toMatchObject({
			projectId: 'project-1',
			location: 'us-central1',
			modelId: 'text-embedding-005',
			embeddingDimension: 768,
			indexEndpointResourceName: 'endpoint-resource',
			indexEndpointId: 'endpoint-1',
			deployedIndexId: 'deployed-1',
			topKDefault: 20,
			topKMax: 100,
			timeoutMs: 4000,
		});
	});

	it('rejects invalid topK configuration', () => {
		expect(() =>
			loadSemanticSearchConfig({
				GCP_PROJECT_ID: 'project-1',
				EMBEDDING_MODEL: 'text-embedding-005',
				EMBEDDING_DIMENSIONS: '768',
				INDEX_ENDPOINT_RESOURCE_NAME: 'endpoint-resource',
				INDEX_ENDPOINT_ID: 'endpoint-1',
				DEPLOYED_INDEX_ID: 'deployed-1',
				SEMANTIC_SEARCH_TOP_K_DEFAULT: '101',
				SEMANTIC_SEARCH_TOP_K_MAX: '100',
			}),
		).toThrow('SEMANTIC_SEARCH_TOP_K_DEFAULT');
	});
});

describe('normalizeSemanticSearchInput', () => {
	it('trims query and applies defaults', () => {
		const normalized = normalizeSemanticSearchInput(
			{ query: '  pago provisional ', traceId: 'trace-1' },
			config,
		);

		expect(normalized).toMatchObject({
			query: 'pago provisional',
			topK: 20,
			timeoutMs: 4000,
			traceId: 'trace-1',
		});
	});

	it('rejects invalid topK values', () => {
		expect(() =>
			normalizeSemanticSearchInput({ query: 'iva', topK: 0 }, config),
		).toThrow(SemanticSearchInputError);
		expect(() =>
			normalizeSemanticSearchInput({ query: 'iva', topK: 101 }, config),
		).toThrow(SemanticSearchInputError);
	});

	it('rejects invalid timeout and year values', () => {
		expect(() =>
			normalizeSemanticSearchInput(
				{ query: 'iva', timeoutMs: -1 },
				config,
			),
		).toThrow(SemanticSearchInputError);
		expect(() =>
			normalizeSemanticSearchInput(
				{ query: 'iva', filters: { year: 0 } },
				config,
			),
		).toThrow(SemanticSearchInputError);
	});
});

describe('buildSemanticSearchRestricts', () => {
	it('builds token and numeric restricts matching PVTT-221 metadata', () => {
		const result = buildSemanticSearchRestricts({
			accessRoleTags: [' Fiscal ', 'ADMIN'],
			documentType: 'Declaracion',
			year: 2024,
			period: 'Q1',
			clientId: 'CLIENT-1',
			rfc: 'XAXX010101000',
		});

		expect(result.restricts).toEqual([
			{ namespace: 'clientId', allowList: ['client-1'] },
			{ namespace: 'rfc', allowList: ['xaxx010101000'] },
			{ namespace: 'documentType', allowList: ['declaracion'] },
			{ namespace: 'period', allowList: ['q1'] },
			{ namespace: 'accessRoleTags', allowList: ['fiscal', 'admin'] },
		]);
		expect(result.numericRestricts).toEqual([
			{ namespace: 'year', valueInt: 2024 },
		]);
	});
});

describe('semanticSearch', () => {
	it('generates a query embedding and calls Vector Search with normalized filters', async () => {
		const embeddingClient = mockEmbeddingClient();
		const vectorSearchClient = mockVectorClient();

		const result = await semanticSearch(
			{ embeddingClient, vectorSearchClient, config },
			{
				query: 'IVA acreditable',
				filters: { year: 2024, accessRoleTags: ['Fiscal'] },
				topK: 5,
				traceId: 'trace-1',
			},
		);

		expect(embeddingClient.generateEmbeddings).toHaveBeenCalledWith({
			texts: ['IVA acreditable'],
			model: 'text-embedding-005',
			dimensions: 768,
			taskType: 'RETRIEVAL_QUERY',
		});
		expect(vectorSearchClient.findNeighbors).toHaveBeenCalledWith(
			expect.objectContaining({
				indexEndpointResourceName: config.indexEndpointResourceName,
				deployedIndexId: 'deployed-1',
				topK: 5,
				restricts: [
					{ namespace: 'accessRoleTags', allowList: ['fiscal'] },
				],
				numericRestricts: [{ namespace: 'year', valueInt: 2024 }],
			}),
		);
		expect(result).toMatchObject({
			mode: 'semantic',
			traceId: 'trace-1',
			fallback: { used: false },
			candidates: [
				{
					vectorId: 'vector-1',
					chunkId: 'chunk-1',
					documentId: 'doc-1',
					driveFileId: 'drive-1',
					similarityScore: 0.91,
					traceId: 'trace-1',
				},
			],
		});
		expect(result.embeddingLatencyMs).toBeGreaterThanOrEqual(0);
		expect(result.vectorSearchLatencyMs).toBeGreaterThanOrEqual(0);
		expect(result.totalLatencyMs).toBeGreaterThanOrEqual(0);
	});

	it('returns fallback when embedding generation fails', async () => {
		const embeddingClient: VertexEmbeddingClientInterface = {
			generateEmbeddings: vi
				.fn()
				.mockRejectedValue(new Error('embedding unavailable')),
		};

		const result = await semanticSearch(
			{ embeddingClient, vectorSearchClient: mockVectorClient(), config },
			{ query: 'IVA', traceId: 'trace-2' },
		);

		expect(result.candidates).toEqual([]);
		expect(result.fallback).toEqual({
			used: true,
			reason: 'embedding unavailable',
		});
	});

	it('returns fallback when Vector Search fails', async () => {
		const vectorSearchClient: SemanticVectorSearchClient = {
			findNeighbors: vi
				.fn()
				.mockRejectedValue(new Error('vector unavailable')),
		};

		const result = await semanticSearch(
			{
				embeddingClient: mockEmbeddingClient(),
				vectorSearchClient,
				config,
			},
			{ query: 'IVA', traceId: 'trace-3' },
		);

		expect(result.candidates).toEqual([]);
		expect(result.fallback).toEqual({
			used: true,
			reason: 'vector unavailable',
		});
		expect(result.embeddingLatencyMs).toBeGreaterThanOrEqual(0);
	});

	it('returns timeout fallback', async () => {
		vi.useFakeTimers();
		const vectorSearchClient: SemanticVectorSearchClient = {
			findNeighbors: vi.fn(
				() => new Promise(() => undefined) as Promise<never>,
			),
		};
		const promise = semanticSearch(
			{
				embeddingClient: mockEmbeddingClient(),
				vectorSearchClient,
				config,
			},
			{ query: 'IVA', timeoutMs: 10 },
		);

		await vi.advanceTimersByTimeAsync(11);
		const result = await promise;
		vi.useRealTimers();

		expect(result.candidates).toEqual([]);
		expect(result.fallback?.used).toBe(true);
		expect(result.fallback?.reason).toContain('timed out');
	});
});

describe('normalizeSemanticVectorNeighbors', () => {
	it('falls back to vectorId as chunkId when metadata is incomplete', () => {
		expect(
			normalizeSemanticVectorNeighbors(
				[{ vectorId: 'chunk-1', similarityScore: 0.8 }],
				'trace-1',
			),
		).toEqual([
			{
				vectorId: 'chunk-1',
				chunkId: 'chunk-1',
				documentId: null,
				driveFileId: null,
				similarityScore: 0.8,
				metadata: { chunkId: 'chunk-1' },
				traceId: 'trace-1',
			},
		]);
	});
});

describe('VertexSemanticVectorSearchClient', () => {
	beforeEach(() => {
		findNeighborsMock.mockReset();
		MatchServiceClientMock.mockClear();
	});

	it('calls MatchServiceClient.findNeighbors and normalizes neighbors', async () => {
		findNeighborsMock.mockResolvedValue([
			{
				nearestNeighbors: [
					{
						neighbors: [
							{
								distance: 0.77,
								datapoint: {
									datapointId: 'vector-1',
									restricts: [
										{
											namespace: 'chunkId',
											allowList: ['chunk-1'],
										},
										{
											namespace: 'documentId',
											allowList: ['doc-1'],
										},
									],
									numericRestricts: [
										{ namespace: 'year', valueInt: 2024 },
									],
								},
							},
						],
					},
				],
			},
		]);
		const client = new VertexSemanticVectorSearchClient({
			location: 'us-central1',
		});

		const result = await client.findNeighbors({
			indexEndpointResourceName: config.indexEndpointResourceName,
			deployedIndexId: 'deployed-1',
			embedding: [0.1, 0.2],
			topK: 3,
			restricts: [{ namespace: 'clientId', allowList: ['client-1'] }],
			numericRestricts: [{ namespace: 'year', valueInt: 2024 }],
			timeoutMs: 3000,
		});

		expect(MatchServiceClientMock).toHaveBeenCalledWith({
			apiEndpoint: 'us-central1-aiplatform.googleapis.com',
		});
		expect(findNeighborsMock).toHaveBeenCalledWith(
			expect.objectContaining({
				indexEndpoint: config.indexEndpointResourceName,
				deployedIndexId: 'deployed-1',
				returnFullDatapoint: true,
				queries: [
					expect.objectContaining({
						neighborCount: 3,
						datapoint: expect.objectContaining({
							featureVector: [0.1, 0.2],
						}),
					}),
				],
			}),
			{ timeout: 3000 },
		);
		expect(result).toEqual([
			{
				vectorId: 'vector-1',
				distance: 0.77,
				metadata: {
					chunkId: 'chunk-1',
					documentId: 'doc-1',
					year: 2024,
				},
			},
		]);
	});
});

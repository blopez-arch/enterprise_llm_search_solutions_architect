import {
	lexicalSearch,
	semanticSearch,
	type LexicalSearchCandidate,
	type SemanticSearchResult,
} from '@indexa/ai';
import type { AccessRoleTag } from '@indexa/contracts';
import type { DatabaseService } from '@indexa/database';
import { DocumentAccessPolicyService } from '@indexa/security';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MetadataService } from '../relevance/metadata.service';
import { RecencyService } from '../relevance/recency.service';
import { RerankerService } from '../relevance/reranker.service';
import { RrfService } from '../relevance/rrf.service';
import { ScoringService } from '../relevance/scoring.service';
import { SearchHttpException } from '../search.errors';
import { SearchService } from '../search.service';

vi.mock('@indexa/ai', () => ({
	createSemanticVectorSearchClient: vi.fn(() => ({ findNeighbors: vi.fn() })),
	createVertexEmbeddingClient: vi.fn(() => ({ generateEmbeddings: vi.fn() })),
	lexicalSearch: vi.fn(),
	loadEmbeddingConfig: vi.fn(() => ({
		projectId: 'project',
		location: 'us-central1',
		model: 'embedding-model',
		dimensions: 768,
		batchSize: 8,
		maxRetries: 1,
		timeoutMs: 1000,
	})),
	loadSemanticSearchConfig: vi.fn(() => ({
		projectId: 'project',
		location: 'us-central1',
		modelId: 'embedding-model',
		embeddingDimension: 768,
		indexEndpointId: 'endpoint',
		indexEndpointResourceName: 'endpoint-resource',
		deployedIndexId: 'deployed',
		topKDefault: 20,
		topKMax: 100,
		timeoutMs: 1000,
	})),
	semanticSearch: vi.fn(),
}));

const lexicalSearchMock = vi.mocked(lexicalSearch);
const semanticSearchMock = vi.mocked(semanticSearch);

function user(roles: readonly AccessRoleTag[] = ['operacion']) {
	return {
		sub: 'user-subject',
		email: 'user@indexa.test',
		displayName: 'User',
		roles,
	};
}

function candidate(
	overrides: Record<string, unknown> = {},
): LexicalSearchCandidate {
	return {
		chunkId: 'chunk-1',
		documentId: 'doc-1',
		driveFileId: 'drive-1',
		title: 'Documento autorizado.pdf',
		snippet: 'snippet sensible que no debe fugarse si se deniega',
		lexicalScore: 10,
		metadata: {
			documentType: 'estado_cuenta',
			businessDomain: 'tesoreria',
			sensitivityClassification: 'banking',
			clientId: 'client-1',
			rfc: 'RFC010101AA1',
			year: 2025,
			period: '2025-01',
			sourcePath: '/Tesoreria/estado.pdf',
			mimeType: 'application/pdf',
			pageStart: 1,
			pageEnd: 1,
			sectionTitle: null,
			...((overrides.metadata as Record<string, unknown> | undefined) ??
				{}),
		},
		...overrides,
	} as LexicalSearchCandidate;
}

function createService() {
	const auditCreate = vi.fn().mockResolvedValue({});
	const tenantFindFirst = vi.fn().mockResolvedValue({ tenantId: 'tenant-1' });
	const semanticChunkFindMany = vi.fn().mockResolvedValue([]);
	const service = new SearchService(
		{
			client: {
				auditEvent: { create: auditCreate },
				tenant: { findFirst: tenantFindFirst },
				semanticChunk: { findMany: semanticChunkFindMany },
			},
		} as unknown as DatabaseService,
		new DocumentAccessPolicyService(),
		new ScoringService(
			new RrfService(),
			new MetadataService(),
			new RecencyService(),
		),
		new RerankerService(),
	);
	return { service, auditCreate, tenantFindFirst, semanticChunkFindMany };
}

async function lexicalSearchForRole(
	roles: readonly AccessRoleTag[],
	result = candidate(),
) {
	lexicalSearchMock.mockResolvedValueOnce([result]);
	const { service, auditCreate } = createService();
	const response = await service.search(
		{ query: 'documento', options: { mode: 'lexical' } },
		'trace-1',
		user(roles),
	);
	return { response, auditCreate };
}

describe('SearchService permissions and audit', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		delete process.env.SEARCH_ALLOW_ANONYMOUS;
	});

	it('allows direccion to see complete results', async () => {
		const { response } = await lexicalSearchForRole(['direccion']);
		expect(response.results).toHaveLength(1);
		expect(response.results[0].title).toBe('Documento autorizado.pdf');
		expect(response.results[0].snippet).toContain('snippet sensible');
	});

	it('allows superadmin to see complete results', async () => {
		const { response } = await lexicalSearchForRole(['superadmin']);
		expect(response.results).toHaveLength(1);
	});

	it('allows tesoreria to see banking documents', async () => {
		const { response } = await lexicalSearchForRole(['tesoreria']);
		expect(response.results).toHaveLength(1);
		expect(response.results[0].metadata.businessDomain).toBe('tesoreria');
	});

	it('denies banking documents to contabilidad_fiscal', async () => {
		const { response } = await lexicalSearchForRole([
			'contabilidad_fiscal',
		]);
		expect(response.results).toEqual([]);
	});

	it('allows nomina_imss to see payroll documents', async () => {
		const { response } = await lexicalSearchForRole(
			['nomina_imss'],
			candidate({
				metadata: {
					documentType: 'sipare',
					businessDomain: 'nomina_imss',
					sensitivityClassification: 'payroll',
				},
			}),
		);
		expect(response.results).toHaveLength(1);
	});

	it('denies payroll documents to operacion', async () => {
		const { response } = await lexicalSearchForRole(
			['operacion'],
			candidate({
				metadata: {
					documentType: 'imss',
					businessDomain: 'nomina_imss',
					sensitivityClassification: 'payroll',
				},
			}),
		);
		expect(response.results).toEqual([]);
	});

	it('allows legal_compliance to see legal sensitive documents', async () => {
		const { response } = await lexicalSearchForRole(
			['legal_compliance'],
			candidate({
				metadata: {
					documentType: 'contrato',
					businessDomain: 'legal_compliance',
					sensitivityClassification: 'legal_sensitive',
				},
			}),
		);
		expect(response.results).toHaveLength(1);
	});

	it('denies legal sensitive documents to tesoreria', async () => {
		const { response } = await lexicalSearchForRole(
			['tesoreria'],
			candidate({
				metadata: {
					documentType: 'contrato',
					businessDomain: 'legal_compliance',
					sensitivityClassification: 'legal_sensitive',
				},
			}),
		);
		expect(response.results).toEqual([]);
	});

	it('does not treat it_ops as business content reader', async () => {
		const { response } = await lexicalSearchForRole(['it_ops']);
		expect(response.results).toEqual([]);
	});

	it('default-denies a document missing classification', async () => {
		const missingClassification = candidate({
			metadata: {
				sensitivityClassification: undefined,
				classification: undefined,
				sensitivityLevel: undefined,
				sensitivity: undefined,
			},
		});
		delete (missingClassification.metadata as Record<string, unknown>)
			.sensitivityClassification;
		const { response } = await lexicalSearchForRole(
			['tesoreria'],
			missingClassification,
		);
		expect(response.results).toEqual([]);
	});

	it('default-denies a result with incomplete permission metadata', async () => {
		const incomplete = candidate({
			metadata: { businessDomain: undefined },
		});
		delete (incomplete.metadata as Record<string, unknown>).businessDomain;
		const { response } = await lexicalSearchForRole(
			['tesoreria'],
			incomplete,
		);
		expect(response.results).toEqual([]);
	});

	it('returns 403 for authenticated users without a valid search role', async () => {
		const { service } = createService();
		await expect(
			service.search(
				{ query: 'documento', options: { mode: 'lexical' } },
				'trace-403',
				{
					...user([]),
					roles: ['unknown'] as unknown as AccessRoleTag[],
				},
			),
		).rejects.toMatchObject({ code: 'FORBIDDEN' });
	});

	it('returns 401 when user context is missing', async () => {
		const { service } = createService();
		await expect(
			service.search(
				{ query: 'documento', options: { mode: 'lexical' } },
				'trace-401',
			),
		).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
	});

	it('allows anonymous search when enabled and uses operacion access', async () => {
		process.env.SEARCH_ALLOW_ANONYMOUS = 'true';
		lexicalSearchMock.mockResolvedValueOnce([
			candidate({
				metadata: {
					documentType: 'reporte_operacion',
					businessDomain: 'operacion',
					sensitivityClassification: 'general',
					sourcePath: '/Operacion/reporte.pdf',
				},
			}),
		]);
		const { service, auditCreate } = createService();

		const response = await service.search(
			{ query: 'documento', options: { mode: 'lexical' } },
			'trace-anonymous',
		);

		expect(response.results).toHaveLength(1);
		expect(auditCreate.mock.calls[0][0].data.metadataJson.roles).toEqual([
			'operacion',
		]);
		expect(auditCreate.mock.calls[0][0].data.actorRef).toBe(
			'anonymous-search@indexa.local',
		);
	});

	it('denies non-operacion documents for anonymous search', async () => {
		process.env.SEARCH_ALLOW_ANONYMOUS = 'true';
		lexicalSearchMock.mockResolvedValueOnce([
			candidate({
				metadata: {
					documentType: 'sipare',
					businessDomain: 'nomina_imss',
					sensitivityClassification: 'payroll',
				},
			}),
		]);
		const { service } = createService();

		const response = await service.search(
			{ query: 'documento', options: { mode: 'lexical' } },
			'trace-anonymous-denied',
		);

		expect(response.results).toEqual([]);
	});

	it('does not expose title, snippet, path, driveUrl, or score for denied results', async () => {
		const { response } = await lexicalSearchForRole([
			'contabilidad_fiscal',
		]);
		expect(response.results).toEqual([]);
		expect(JSON.stringify(response)).not.toContain('snippet sensible');
		expect(JSON.stringify(response)).not.toContain(
			'Documento autorizado.pdf',
		);
		expect(JSON.stringify(response)).not.toContain('/Tesoreria/estado.pdf');
	});

	it('emits search.query.executed audit with traceId and without snippets', async () => {
		const { response, auditCreate } = await lexicalSearchForRole([
			'tesoreria',
		]);
		expect(response.results).toHaveLength(1);
		expect(auditCreate).toHaveBeenCalledTimes(1);
		const call = auditCreate.mock.calls[0][0];
		expect(call.data.action).toBe('execute');
		expect(call.data.resourceType).toBe('search_query');
		expect(call.data.metadataJson).toMatchObject({
			eventType: 'search.query.executed',
			traceId: 'trace-1',
			roles: ['tesoreria'],
			resultCount: 1,
			deniedResultCount: 0,
		});
		expect(call.data.metadataJson.queryHash).toMatch(/^[a-f0-9]{64}$/u);
		expect(JSON.stringify(call.data.metadataJson)).not.toContain(
			'snippet sensible',
		);
	});

	it('records denied count in audit without exposing hidden result count to response', async () => {
		const { response, auditCreate } = await lexicalSearchForRole([
			'contabilidad_fiscal',
		]);
		expect(response.results).toEqual([]);
		expect(response.pagination.returned).toBe(0);
		expect(JSON.stringify(response)).not.toContain('deniedResultCount');
		expect(
			auditCreate.mock.calls[0][0].data.metadataJson.deniedResultCount,
		).toBe(1);
	});

	it('passes role tags to semantic prefilter for non-privileged users', async () => {
		lexicalSearchMock.mockResolvedValueOnce([]);
		semanticSearchMock.mockResolvedValueOnce({
			mode: 'semantic',
			traceId: 'trace-semantic',
			candidates: [
				{
					vectorId: 'vector-1',
					chunkId: 'chunk-1',
					similarityScore: 0.8,
					metadata: {
						chunkId: 'chunk-1',
						documentId: 'doc-1',
						driveFileId: 'drive-1',
						documentType: 'estado_cuenta',
						businessDomain: 'tesoreria',
						sensitivityClassification: 'banking',
					},
				},
			],
		} as SemanticSearchResult);
		const { service } = createService();
		await service.search(
			{ query: 'documento', options: { mode: 'semantic' } },
			'trace-semantic',
			user(['tesoreria']),
		);
		expect(semanticSearchMock).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({
				filters: expect.objectContaining({
					accessRoleTags: ['tesoreria'],
				}),
			}),
		);
	});

	it('hydrates semantic snippet from chunk text when chunkId exists', async () => {
		lexicalSearchMock.mockResolvedValueOnce([]);
		semanticSearchMock.mockResolvedValueOnce({
			mode: 'semantic',
			traceId: 'trace-semantic-snippet',
			candidates: [
				{
					vectorId: 'vector-2',
					chunkId: 'chunk-sem-1',
					documentId: 'doc-sem-1',
					driveFileId: 'drive-sem-1',
					similarityScore: 0.91,
					metadata: {
						chunkId: 'chunk-sem-1',
						documentId: 'doc-sem-1',
						driveFileId: 'drive-sem-1',
						documentType: 'estado_cuenta',
						businessDomain: 'tesoreria',
						sensitivityClassification: 'banking',
					},
				},
			],
		} as SemanticSearchResult);

		const { service, semanticChunkFindMany } = createService();
		semanticChunkFindMany.mockResolvedValueOnce([
			{
				chunkId: 'chunk-sem-1',
				documentId: 'doc-sem-1',
				text: 'Este es el contenido semantico del chunk que debe poblar el snippet en el resultado.',
				pageStart: 2,
				pageEnd: 2,
				heading: 'Estado de Cuenta',
				document: {
					sensitivity: 'banking',
					sourceFile: {
						driveFileId: 'drive-sem-1',
						sharedDriveId: 'shared-1',
						folderId: 'folder-1',
						name: 'estado-cuenta.pdf',
						path: '/Tesoreria/estado-cuenta.pdf',
						mimeType: 'application/pdf',
						webViewLink:
							'https://drive.google.com/file/d/drive-sem-1/view',
					},
					client: {
						clientId: 'client-1',
						legalName: 'Cliente Demo SA',
						shortName: 'Demo',
						rfc: 'RFC010101AA1',
					},
					fiscalPeriod: {
						fiscalYear: 2025,
						fiscalMonth: 1,
					},
					documentCategory: {
						code: 'estado_cuenta',
						domain: 'tesoreria',
						defaultSensitivity: 'banking',
					},
				},
			},
		]);

		const response = await service.search(
			{ query: 'estado de cuenta', options: { mode: 'semantic' } },
			'trace-semantic-snippet',
			user(['tesoreria']),
		);

		expect(response.results).toHaveLength(1);
		expect(response.results[0].chunkId).toBe('chunk-sem-1');
		expect(response.results[0].snippet).toContain(
			'contenido semantico del chunk',
		);
	});

	it('rejects requests without query or filters before executing search', async () => {
		const { service } = createService();
		await expect(
			service.search({}, 'trace-empty', user()),
		).rejects.toBeInstanceOf(SearchHttpException);
		await expect(
			service.search({}, 'trace-empty', user()),
		).rejects.toMatchObject({
			code: 'SEARCH_EMPTY_INPUT',
		});
		expect(lexicalSearchMock).not.toHaveBeenCalled();
	});
});

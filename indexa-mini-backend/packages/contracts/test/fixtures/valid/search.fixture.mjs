/**
 * Valid search contract fixtures.
 * Covers: search request with fiscal filters, search response with score breakdown.
 */

/** A search request with fiscal/accounting filters. */
export const validSearchRequest = {
	query: 'facturas de servicios profesionales Acme 2025',
	filters: {
		rfc: 'ACM950101XY1',
		fiscalYear: 2025,
		category: 'factura',
		areaResponsable: 'contabilidad_fiscal',
	},
	topK: 10,
	pagination: { page: 1, pageSize: 10 },
	searchMode: 'hybrid',
	accessRole: 'contabilidad_fiscal',
	rerank: { enabled: true, maxCandidates: 50 },
	queryRewrite: { enabled: false },
	useCache: true,
	correlationId: 'corr_search_001_user_xyz',
};

/** A minimal search request — only query is truly required at API level. */
export const validSearchRequestMinimal = {
	query: 'declaración anual 2024',
};

/** A search response with hits and score breakdown. */
export const validSearchResponse = {
	hits: [
		{
			documentId: 'doc_01HXYZ1234567890ABCDEF',
			chunkId: 'chk_01READY000000000000',
			snippet: '...servicios profesionales de asesoría fiscal correspondiente al mes de noviembre 2025...',
			score: {
				semanticScore: 0.92,
				lexicalScore: 0.78,
				metadataScore: 0.95,
				recencyScore: 0.88,
				accessScore: 1.0,
				rerankScore: 0.91,
				finalScore: 0.91,
			},
			metadata: {
				category: 'factura',
				rfc: 'ACM950101XY1',
				razonSocial: 'Acme Corporation S.A. de C.V.',
				fiscalYear: 2025,
				periodLabel: 'Noviembre 2025',
				areaResponsable: 'contabilidad_fiscal',
				carpeta: '/Clientes/Acme Corp/Fiscal 2025/Facturas',
				mimeType: 'application/pdf',
				fileName: 'FACTURA-001-2025.pdf',
				pageOrSection: 'Página 1 - Conceptos',
			},
			sourcePath: '/Clientes/Acme Corp/Fiscal 2025/Facturas/FACTURA-001-2025.pdf',
			driveLink: 'https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms/view',
			pageOrSection: 'Página 1',
		},
		{
			documentId: 'doc_03INDEXED00000000000',
			snippet: '...ingresos acumulables del ejercicio fiscal 2024...',
			score: {
				semanticScore: 0.75,
				finalScore: 0.72,
			},
			metadata: {
				category: 'declaracion_fiscal',
				rfc: 'GAM890415XZ2',
				razonSocial: 'Gamma S.A. de C.V.',
				fiscalYear: 2024,
				mimeType: 'application/pdf',
				fileName: 'DECLARACION-ANUAL-2024.pdf',
			},
			sourcePath: '/Clientes/Gamma SA/Fiscal 2025/Declaraciones/DECLARACION-ANUAL-2024.pdf',
		},
	],
	totalHits: 2,
	page: 1,
	pageSize: 10,
	hasNextPage: false,
	searchMode: 'hybrid',
	fromCache: false,
	traceId: 'trace_search_abc123def456',
	correlationId: 'corr_search_001_user_xyz',
	latencyMs: 245,
	timestamp: '2025-11-15T10:00:00.000Z',
};

/** An empty search response (no hits). */
export const validSearchResponseEmpty = {
	hits: [],
	totalHits: 0,
	page: 1,
	pageSize: 10,
	hasNextPage: false,
	searchMode: 'semantic',
	fromCache: true,
	traceId: 'trace_search_empty_001',
	correlationId: 'corr_search_empty_001',
	latencyMs: 12,
	timestamp: '2025-11-15T10:01:00.000Z',
};

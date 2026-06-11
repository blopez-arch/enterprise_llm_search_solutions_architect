/**
 * Valid chunk contract fixtures.
 * Covers: chunk ready for embedding, chunk with embedding ref.
 */

/** A chunk ready for embedding — has content hash and location but no embedding yet. */
export const validChunkReadyForEmbedding = {
	id: 'chk_01READY000000000000',
	documentId: 'doc_01HXYZ1234567890ABCDEF',
	chunkIndex: 0,
	content: 'FACTURA: Concepto de servicios profesionales de asesoría fiscal correspondiente al mes de noviembre 2025. RFC emisor: ACM950101XY1. Monto: $45,000.00 MXN más IVA.',
	contentHash: 'sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
	location: {
		page: 1,
		section: 'Conceptos',
		startOffset: 0,
		endOffset: 165,
	},
	metadata: {
		language: 'es',
		relevanceWeight: 0.85,
		keyTerms: ['factura', 'servicios profesionales', 'asesoría fiscal', 'noviembre 2025'],
	},
	embeddingRef: null,
	tokenCount: 42,
	createdAt: '2025-11-15T09:10:00.000Z',
	updatedAt: '2025-11-15T09:10:00.000Z',
};

/** A chunk that already has an embedding reference. */
export const validChunkWithEmbedding = {
	id: 'chk_02EMBED000000000000',
	documentId: 'doc_03INDEXED00000000000',
	chunkIndex: 3,
	content: 'Ingresos acumulables del ejercicio fiscal 2024: $12,500,000.00 MXN. Deducciones autorizadas: $8,750,000.00 MXN. Resultado fiscal: $3,750,000.00 MXN.',
	contentHash: 'sha256:a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2',
	location: {
		page: 4,
		section: 'Resumen de Ingresos',
		startOffset: 1200,
		endOffset: 1380,
	},
	metadata: {
		language: 'es',
		relevanceWeight: 0.95,
		keyTerms: ['ingresos acumulables', 'deducciones', 'resultado fiscal', '2024'],
	},
	embeddingRef: {
		model: 'text-embedding-004',
		dimensions: 768,
		generatedAt: '2025-03-15T11:15:00.000Z',
		isStale: false,
	},
	tokenCount: 38,
	createdAt: '2025-03-15T10:30:00.000Z',
	updatedAt: '2025-03-15T11:15:00.000Z',
};

/** Minimal valid chunk with only required fields populated. */
export const validChunkMinimal = {
	id: 'chk_03MINIMAL0000000000',
	documentId: 'doc_01HXYZ1234567890ABCDEF',
	chunkIndex: 1,
	content: 'Subtotal: $45,000.00. IVA 16%: $7,200.00. Total: $52,200.00.',
	contentHash: 'sha256:deadbeef0123456789abcdef0123456789abcdef0123456789abcdef01234567',
	location: {
		startOffset: 166,
		endOffset: 226,
	},
	metadata: {},
	embeddingRef: null,
	tokenCount: 18,
	createdAt: '2025-11-15T09:10:05.000Z',
	updatedAt: '2025-11-15T09:10:05.000Z',
};

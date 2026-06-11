/**
 * Invalid chunk contract fixtures.
 */

/** Missing documentId. */
export const invalidChunkNoDocumentId = {
	payload: {
		id: 'chk_INVALID_NO_DOC',
		// documentId is missing
		chunkIndex: 0,
		content: 'Some content here.',
		contentHash: 'sha256:abcdef1234567890',
		location: { startOffset: 0, endOffset: 18 },
		metadata: {},
		embeddingRef: null,
		tokenCount: 5,
		createdAt: '2025-01-01T00:00:00.000Z',
		updatedAt: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'documentId is required',
	missingField: 'documentId',
};

/** Negative chunkIndex. */
export const invalidChunkNegativeIndex = {
	payload: {
		id: 'chk_INVALID_NEG_IDX',
		documentId: 'doc_valid123',
		chunkIndex: -1,
		content: 'Some content.',
		contentHash: 'sha256:abc123',
		location: { startOffset: 0, endOffset: 13 },
		metadata: {},
		embeddingRef: null,
		tokenCount: 3,
		createdAt: '2025-01-01T00:00:00.000Z',
		updatedAt: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'chunkIndex must be >= 0',
	invalidField: 'chunkIndex',
};

/** Empty content string. */
export const invalidChunkEmptyContent = {
	payload: {
		id: 'chk_INVALID_EMPTY',
		documentId: 'doc_valid123',
		chunkIndex: 0,
		content: '',
		contentHash: 'sha256:e3b0c44298fc1c14',
		location: { startOffset: 0, endOffset: 0 },
		metadata: {},
		embeddingRef: null,
		tokenCount: 0,
		createdAt: '2025-01-01T00:00:00.000Z',
		updatedAt: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'content must not be empty',
	invalidField: 'content',
};

/** Missing contentHash. */
export const invalidChunkNoHash = {
	payload: {
		id: 'chk_INVALID_NO_HASH',
		documentId: 'doc_valid123',
		chunkIndex: 2,
		content: 'Valid content here.',
		// contentHash is missing
		location: { startOffset: 0, endOffset: 19 },
		metadata: {},
		embeddingRef: null,
		tokenCount: 4,
		createdAt: '2025-01-01T00:00:00.000Z',
		updatedAt: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'contentHash is required',
	missingField: 'contentHash',
};

/** Location with endOffset < startOffset. */
export const invalidChunkBadLocation = {
	payload: {
		id: 'chk_INVALID_BAD_LOC',
		documentId: 'doc_valid123',
		chunkIndex: 0,
		content: 'Some text.',
		contentHash: 'sha256:xyz789',
		location: { startOffset: 100, endOffset: 50 },
		metadata: {},
		embeddingRef: null,
		tokenCount: 2,
		createdAt: '2025-01-01T00:00:00.000Z',
		updatedAt: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'location.endOffset must be >= location.startOffset',
	invalidField: 'location',
};

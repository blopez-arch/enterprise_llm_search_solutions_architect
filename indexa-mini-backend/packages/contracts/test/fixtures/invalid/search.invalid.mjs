/**
 * Invalid search contract fixtures.
 */

/** SearchRequest with topK > 100. */
export const invalidSearchTopKTooHigh = {
	payload: {
		query: 'facturas 2025',
		topK: 500,
	},
	expectedError: 'topK must be between 1 and 100',
	invalidField: 'topK',
};

/** SearchRequest with topK < 1. */
export const invalidSearchTopKTooLow = {
	payload: {
		query: 'declaraciones',
		topK: 0,
	},
	expectedError: 'topK must be between 1 and 100',
	invalidField: 'topK',
};

/** SearchRequest with empty query. */
export const invalidSearchEmptyQuery = {
	payload: {
		query: '',
		topK: 10,
	},
	expectedError: 'query must be between 1 and 500 characters',
	invalidField: 'query',
};

/** SearchRequest with query > 500 chars. */
export const invalidSearchQueryTooLong = {
	payload: {
		query: 'x'.repeat(501),
		topK: 10,
	},
	expectedError: 'query must be between 1 and 500 characters',
	invalidField: 'query',
};

/** SearchRequest with invalid searchMode. */
export const invalidSearchBadMode = {
	payload: {
		query: 'facturas',
		searchMode: 'quantum_search',
	},
	expectedError: 'searchMode must be one of: semantic, lexical, hybrid',
	invalidField: 'searchMode',
};

/** SearchResponse missing traceId. */
export const invalidSearchResponseNoTrace = {
	payload: {
		hits: [],
		totalHits: 0,
		page: 1,
		pageSize: 10,
		hasNextPage: false,
		searchMode: 'hybrid',
		fromCache: false,
		// traceId is missing
		correlationId: 'corr_test',
		latencyMs: 10,
		timestamp: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'traceId is required',
	missingField: 'traceId',
};

/** SearchResponse with negative latencyMs. */
export const invalidSearchResponseBadLatency = {
	payload: {
		hits: [],
		totalHits: 0,
		page: 1,
		pageSize: 10,
		hasNextPage: false,
		searchMode: 'semantic',
		fromCache: false,
		traceId: 'trace_test',
		correlationId: 'corr_test',
		latencyMs: -5,
		timestamp: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'latencyMs must be >= 0',
	invalidField: 'latencyMs',
};

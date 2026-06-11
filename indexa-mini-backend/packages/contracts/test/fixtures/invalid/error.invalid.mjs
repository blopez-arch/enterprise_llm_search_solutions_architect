/**
 * Invalid error contract fixtures.
 */

/** ErrorResponse missing traceId. */
export const invalidErrorNoTraceId = {
	payload: {
		errorCode: 'INTERNAL_ERROR',
		message: 'Something went wrong.',
		// traceId is missing
		correlationId: 'corr_err_001',
		timestamp: '2025-01-01T00:00:00.000Z',
		severity: 'high',
	},
	expectedError: 'traceId is required',
	missingField: 'traceId',
};

/** ErrorResponse missing correlationId. */
export const invalidErrorNoCorrelationId = {
	payload: {
		errorCode: 'INTERNAL_ERROR',
		message: 'Something went wrong.',
		traceId: 'trace_err_001',
		// correlationId is missing
		timestamp: '2025-01-01T00:00:00.000Z',
		severity: 'high',
	},
	expectedError: 'correlationId is required',
	missingField: 'correlationId',
};

/** ErrorResponse with invalid errorCode. */
export const invalidErrorBadCode = {
	payload: {
		errorCode: 'UNKNOWN_ERROR_CODE',
		message: 'Something happened.',
		traceId: 'trace_err_002',
		correlationId: 'corr_err_002',
		timestamp: '2025-01-01T00:00:00.000Z',
		severity: 'medium',
	},
	expectedError: 'errorCode must be a valid ErrorCode',
	invalidField: 'errorCode',
};

/** ErrorResponse with invalid severity. */
export const invalidErrorBadSeverity = {
	payload: {
		errorCode: 'VALIDATION_ERROR',
		message: 'Bad input.',
		traceId: 'trace_err_003',
		correlationId: 'corr_err_003',
		timestamp: '2025-01-01T00:00:00.000Z',
		severity: 'extreme',
	},
	expectedError: 'severity must be one of: low, medium, high, critical',
	invalidField: 'severity',
};

/** ErrorResponse missing timestamp. */
export const invalidErrorNoTimestamp = {
	payload: {
		errorCode: 'NOT_FOUND',
		message: 'Resource not found.',
		traceId: 'trace_err_004',
		correlationId: 'corr_err_004',
		// timestamp is missing
		severity: 'low',
	},
	expectedError: 'timestamp is required',
	missingField: 'timestamp',
};

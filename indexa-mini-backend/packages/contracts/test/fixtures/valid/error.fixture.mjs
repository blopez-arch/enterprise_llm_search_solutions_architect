/**
 * Valid error contract fixtures.
 * Covers: validation error, search timeout, internal error.
 */

/** A validation error with field details. */
export const validErrorValidation = {
	errorCode: 'VALIDATION_ERROR',
	message: 'La solicitud contiene campos inválidos.',
	traceId: 'trace_err_validation_001',
	correlationId: 'corr_err_validation_001',
	timestamp: '2025-11-15T10:00:00.000Z',
	severity: 'low',
	validationErrors: [
		{
			field: 'filters.fiscalYear',
			message: 'El año fiscal debe ser un número entre 2000 y 2100.',
			constraint: 'min',
			rejectedValue: 1999,
		},
		{
			field: 'topK',
			message: 'topK debe estar entre 1 y 100.',
			constraint: 'max',
			rejectedValue: 500,
		},
	],
};

/** A search timeout error. */
export const validErrorSearchTimeout = {
	errorCode: 'SEARCH_TIMEOUT',
	message: 'La búsqueda excedió el tiempo límite de 30 segundos.',
	traceId: 'trace_err_timeout_001',
	correlationId: 'corr_err_timeout_001',
	timestamp: '2025-11-15T10:00:30.000Z',
	severity: 'high',
	retryAfterSeconds: 5,
};

/** An internal error without leaking sensitive data. */
export const validErrorInternal = {
	errorCode: 'INTERNAL_ERROR',
	message: 'Error interno del servidor. Contacte soporte si el problema persiste.',
	traceId: 'trace_err_internal_001',
	correlationId: 'corr_err_internal_001',
	timestamp: '2025-11-15T10:01:00.000Z',
	severity: 'critical',
};

/** A rate-limited error with retry hint. */
export const validErrorRateLimited = {
	errorCode: 'RATE_LIMITED',
	message: 'Se ha excedido el límite de solicitudes. Intente nuevamente.',
	traceId: 'trace_err_ratelimit_001',
	correlationId: 'corr_err_ratelimit_001',
	timestamp: '2025-11-15T10:02:00.000Z',
	severity: 'medium',
	retryAfterSeconds: 60,
};

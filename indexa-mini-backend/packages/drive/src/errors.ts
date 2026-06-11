/**
 * Drive domain errors.
 * Translates Google API errors into domain-specific error types.
 */

/** Base error for all Drive API operations. */
export class DriveApiError extends Error {
	readonly statusCode?: number;

	constructor(message: string, statusCode?: number, cause?: unknown) {
		super(message, { cause });
		this.name = 'DriveApiError';
		this.statusCode = statusCode;
	}
}

/** Authentication or authorization failure (401/403). */
export class DriveAuthError extends DriveApiError {
	constructor(message: string, statusCode: number = 403, cause?: unknown) {
		super(message, statusCode, cause);
		this.name = 'DriveAuthError';
	}
}

/** Resource not found (404). */
export class DriveNotFoundError extends DriveApiError {
	constructor(message: string, cause?: unknown) {
		super(message, 404, cause);
		this.name = 'DriveNotFoundError';
	}
}

/** Rate limit exceeded (429). */
export class DriveRateLimitError extends DriveApiError {
	/** Retry after milliseconds, if provided by the API. */
	readonly retryAfterMs?: number;

	constructor(message: string, retryAfterMs?: number, cause?: unknown) {
		super(message, 429, cause);
		this.name = 'DriveRateLimitError';
		this.retryAfterMs = retryAfterMs;
	}
}

/** Transient server error (5xx), retryable. */
export class DriveTransientError extends DriveApiError {
	constructor(message: string, statusCode: number = 500, cause?: unknown) {
		super(message, statusCode, cause);
		this.name = 'DriveTransientError';
	}
}

/**
 * Translates a Google API error (GaxiosError) into a domain error.
 */
export function translateDriveError(error: unknown): DriveApiError {
	const status = extractStatusCode(error);
	const message = extractMessage(error);

	if (status === 401 || status === 403) {
		return new DriveAuthError(message, status, error);
	}
	if (status === 404) {
		return new DriveNotFoundError(message, error);
	}
	if (status === 429) {
		const retryAfter = extractRetryAfter(error);
		return new DriveRateLimitError(message, retryAfter, error);
	}
	if (status && status >= 500) {
		return new DriveTransientError(message, status, error);
	}

	return new DriveApiError(message, status, error);
}

function extractStatusCode(error: unknown): number | undefined {
	if (
		error &&
		typeof error === 'object' &&
		'response' in error &&
		error.response &&
		typeof error.response === 'object' &&
		'status' in error.response
	) {
		return (error.response as { status: number }).status;
	}
	if (error && typeof error === 'object' && 'code' in error) {
		const code = (error as { code: unknown }).code;
		if (typeof code === 'number') return code;
	}
	return undefined;
}

function extractMessage(error: unknown): string {
	if (error instanceof Error) return error.message;
	return String(error);
}

function extractRetryAfter(error: unknown): number | undefined {
	if (
		error &&
		typeof error === 'object' &&
		'response' in error &&
		error.response &&
		typeof error.response === 'object' &&
		'headers' in error.response
	) {
		const headers = (error.response as { headers?: Record<string, string> })
			.headers;
		const retryAfter = headers?.['retry-after'];
		if (retryAfter) {
			const seconds = parseInt(retryAfter, 10);
			if (!isNaN(seconds)) return seconds * 1000;
		}
	}
	return undefined;
}

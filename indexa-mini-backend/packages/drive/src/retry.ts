/**
 * Retry utility with exponential backoff and jitter.
 * Used for transient Drive API errors and rate limits.
 */

import {
	DriveRateLimitError,
	DriveTransientError,
	DriveApiError,
} from './errors.js';

export interface RetryOptions {
	/** Maximum number of retry attempts (default: 5). */
	maxAttempts?: number;
	/** Base delay in milliseconds (default: 1000). */
	baseDelayMs?: number;
	/** Maximum delay in milliseconds (default: 60000). */
	maxDelayMs?: number;
	/** Whether to add jitter (default: true). */
	jitter?: boolean;
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
	maxAttempts: 5,
	baseDelayMs: 1000,
	maxDelayMs: 60_000,
	jitter: true,
};

/**
 * Determines if an error is retryable.
 */
export function isRetryable(error: unknown): boolean {
	if (error instanceof DriveRateLimitError) return true;
	if (error instanceof DriveTransientError) return true;
	return false;
}

/**
 * Calculates the delay before the next retry attempt.
 */
export function calculateDelay(
	attempt: number,
	options: Required<RetryOptions>,
	error?: unknown,
): number {
	// If rate limit error provides a retry-after, use it
	if (error instanceof DriveRateLimitError && error.retryAfterMs) {
		return Math.min(error.retryAfterMs, options.maxDelayMs);
	}

	// Exponential backoff: baseDelay * 2^attempt
	let delay = options.baseDelayMs * Math.pow(2, attempt);
	delay = Math.min(delay, options.maxDelayMs);

	// Add jitter (±25%)
	if (options.jitter) {
		const jitterRange = delay * 0.25;
		delay += Math.random() * jitterRange * 2 - jitterRange;
	}

	return Math.max(0, Math.round(delay));
}

/**
 * Executes an async function with retry logic.
 * Retries on DriveRateLimitError and DriveTransientError.
 */
export async function withRetry<T>(
	fn: () => Promise<T>,
	options?: RetryOptions,
): Promise<T> {
	const opts = { ...DEFAULT_OPTIONS, ...options };

	let lastError: unknown;

	for (let attempt = 0; attempt <= opts.maxAttempts; attempt++) {
		try {
			return await fn();
		} catch (error) {
			lastError = error;

			if (attempt >= opts.maxAttempts || !isRetryable(error)) {
				throw error;
			}

			const delay = calculateDelay(attempt, opts, error);
			await sleep(delay);
		}
	}

	// Should not reach here, but TypeScript needs this
	throw lastError;
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

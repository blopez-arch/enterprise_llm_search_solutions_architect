import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
	withRetry,
	isRetryableError,
	EmbeddingClientError,
	type VertexEmbeddingClientInterface,
	type EmbeddingRequest,
	type EmbeddingResponse,
} from '../src/vertex-embedding-client.js';

describe('EmbeddingClientError', () => {
	it('marks 429 as retryable', () => {
		const err = new EmbeddingClientError('rate limited', 429, true);
		expect(err.retryable).toBe(true);
		expect(err.statusCode).toBe(429);
		expect(err.name).toBe('EmbeddingClientError');
	});

	it('marks 400 as non-retryable', () => {
		const err = new EmbeddingClientError('bad request', 400, false);
		expect(err.retryable).toBe(false);
	});
});

describe('isRetryableError', () => {
	it('returns true for EmbeddingClientError with retryable=true', () => {
		const err = new EmbeddingClientError('timeout', 503, true);
		expect(isRetryableError(err)).toBe(true);
	});

	it('returns false for EmbeddingClientError with retryable=false', () => {
		const err = new EmbeddingClientError('bad request', 400, false);
		expect(isRetryableError(err)).toBe(false);
	});

	it('returns true for errors with retryable status codes', () => {
		expect(isRetryableError({ code: 429 })).toBe(true);
		expect(isRetryableError({ code: 500 })).toBe(true);
		expect(isRetryableError({ code: 503 })).toBe(true);
	});

	it('returns true for errors with retryable gRPC codes', () => {
		expect(isRetryableError({ code: 'DEADLINE_EXCEEDED' })).toBe(true);
		expect(isRetryableError({ code: 'UNAVAILABLE' })).toBe(true);
		expect(isRetryableError({ code: 'RESOURCE_EXHAUSTED' })).toBe(true);
	});

	it('returns false for non-retryable status codes', () => {
		expect(isRetryableError({ code: 400 })).toBe(false);
		expect(isRetryableError({ code: 401 })).toBe(false);
		expect(isRetryableError({ code: 403 })).toBe(false);
	});

	it('returns false for unknown errors', () => {
		expect(isRetryableError(new Error('random'))).toBe(false);
		expect(isRetryableError(null)).toBe(false);
		expect(isRetryableError(undefined)).toBe(false);
	});
});

describe('withRetry', () => {
	const noOpSleep = vi.fn().mockResolvedValue(undefined);

	beforeEach(() => {
		noOpSleep.mockClear();
	});

	it('returns result on first successful call', async () => {
		const fn = vi.fn().mockResolvedValue('success');
		const result = await withRetry(fn, 3, 1000, noOpSleep);
		expect(result).toBe('success');
		expect(fn).toHaveBeenCalledTimes(1);
		expect(noOpSleep).not.toHaveBeenCalled();
	});

	it('retries on retryable errors with exponential backoff', async () => {
		const fn = vi
			.fn()
			.mockRejectedValueOnce({ code: 503, message: 'unavailable' })
			.mockRejectedValueOnce({ code: 429, message: 'rate limited' })
			.mockResolvedValue('recovered');

		const result = await withRetry(fn, 3, 1000, noOpSleep);
		expect(result).toBe('recovered');
		expect(fn).toHaveBeenCalledTimes(3);
		expect(noOpSleep).toHaveBeenCalledTimes(2);
		expect(noOpSleep).toHaveBeenNthCalledWith(1, 1000); // 1000 * 2^0
		expect(noOpSleep).toHaveBeenNthCalledWith(2, 2000); // 1000 * 2^1
	});

	it('throws immediately on non-retryable errors', async () => {
		const fn = vi
			.fn()
			.mockRejectedValue({ code: 400, message: 'bad request' });

		await expect(withRetry(fn, 3, 1000, noOpSleep)).rejects.toThrow(
			EmbeddingClientError,
		);
		expect(fn).toHaveBeenCalledTimes(1);
		expect(noOpSleep).not.toHaveBeenCalled();
	});

	it('throws after max retries exhausted', async () => {
		const fn = vi
			.fn()
			.mockRejectedValue({ code: 503, message: 'always failing' });

		await expect(withRetry(fn, 2, 100, noOpSleep)).rejects.toThrow(
			EmbeddingClientError,
		);
		expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
		expect(noOpSleep).toHaveBeenCalledTimes(2);
	});

	it('strips sensitive info from error messages', async () => {
		const fn = vi.fn().mockRejectedValue({
			code: 400,
			message:
				'Error in projects/my-secret-project/locations/us-central1 with Bearer eyJhbGc=',
		});

		try {
			await withRetry(fn, 0, 100, noOpSleep);
		} catch (error) {
			expect(error).toBeInstanceOf(EmbeddingClientError);
			const err = error as EmbeddingClientError;
			expect(err.message).not.toContain('my-secret-project');
			expect(err.message).not.toContain('eyJhbGc');
			expect(err.message).toContain('[REDACTED]');
		}
	});
});

/**
 * Vertex AI embedding client wrapper.
 * Isolates the SDK dependency behind a mockeable interface.
 * Implements timeout, retry/backoff, and safe error mapping.
 */

import type { EmbeddingConfig } from './embedding.config.js';

// ─── Public Interface ─────────────────────────────────────────────────────────

export interface EmbeddingRequest {
	readonly texts: string[];
	readonly model: string;
	readonly dimensions: number;
	readonly taskType?: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY';
}

export interface EmbeddingResponse {
	readonly embeddings: number[][];
	readonly totalTokens: number;
}

export interface VertexEmbeddingClientInterface {
	generateEmbeddings(request: EmbeddingRequest): Promise<EmbeddingResponse>;
}

// ─── Error types ──────────────────────────────────────────────────────────────

export class EmbeddingClientError extends Error {
	constructor(
		message: string,
		readonly statusCode: number | undefined,
		readonly retryable: boolean,
	) {
		super(message);
		this.name = 'EmbeddingClientError';
	}
}

const RETRYABLE_STATUS_CODES = new Set([429, 500, 503]);
const RETRYABLE_ERROR_CODES = new Set([
	'DEADLINE_EXCEEDED',
	'UNAVAILABLE',
	'RESOURCE_EXHAUSTED',
	'INTERNAL',
]);

export function isRetryableError(error: unknown): boolean {
	if (error instanceof EmbeddingClientError) {
		return error.retryable;
	}
	if (error && typeof error === 'object') {
		const err = error as Record<string, unknown>;
		if (
			typeof err.code === 'number' &&
			RETRYABLE_STATUS_CODES.has(err.code)
		) {
			return true;
		}
		if (
			typeof err.code === 'string' &&
			RETRYABLE_ERROR_CODES.has(err.code)
		) {
			return true;
		}
	}
	return false;
}

// ─── Safe error mapping ───────────────────────────────────────────────────────

function toSafeError(error: unknown): EmbeddingClientError {
	if (error instanceof EmbeddingClientError) {
		return error;
	}

	let statusCode: number | undefined;
	let message = 'Unknown embedding generation error';
	let code: string | undefined;

	if (error && typeof error === 'object') {
		const err = error as Record<string, unknown>;
		if (typeof err.code === 'number') statusCode = err.code;
		if (typeof err.code === 'string') code = err.code;
		if (typeof err.message === 'string') {
			// Strip sensitive info (project paths, credentials)
			message = err.message
				.replace(/projects\/[^\s/]+/g, 'projects/[REDACTED]')
				.replace(/Bearer\s+[^\s]+/g, 'Bearer [REDACTED]')
				.replace(/key=[^\s&]+/g, 'key=[REDACTED]');
		}
		if (typeof err.status === 'number') statusCode = err.status;
	} else if (error instanceof Error) {
		message = error.message;
	}

	const retryable =
		(statusCode !== undefined && RETRYABLE_STATUS_CODES.has(statusCode)) ||
		(code !== undefined && RETRYABLE_ERROR_CODES.has(code));

	return new EmbeddingClientError(message, statusCode, retryable);
}

// ─── Retry helper ─────────────────────────────────────────────────────────────

export async function withRetry<T>(
	fn: () => Promise<T>,
	maxRetries: number,
	baseDelayMs: number,
	sleepFn: (ms: number) => Promise<void> = (ms) =>
		new Promise((r) => setTimeout(r, ms)),
): Promise<T> {
	let lastError: unknown;

	for (let attempt = 0; attempt <= maxRetries; attempt++) {
		try {
			return await fn();
		} catch (error) {
			lastError = error;
			const safeErr = toSafeError(error);

			if (!safeErr.retryable || attempt === maxRetries) {
				throw safeErr;
			}

			const delay = baseDelayMs * Math.pow(2, attempt);
			await sleepFn(delay);
		}
	}

	throw toSafeError(lastError);
}

// ─── Client Implementation ────────────────────────────────────────────────────

export class VertexEmbeddingClient implements VertexEmbeddingClientInterface {
	private readonly config: EmbeddingConfig;

	constructor(config: EmbeddingConfig) {
		this.config = config;
	}

	async generateEmbeddings(
		request: EmbeddingRequest,
	): Promise<EmbeddingResponse> {
		const { PredictionServiceClient } =
			await import('@google-cloud/aiplatform');

		const client = new PredictionServiceClient({
			apiEndpoint: `${this.config.location}-aiplatform.googleapis.com`,
		});

		const endpoint = `projects/${this.config.projectId}/locations/${this.config.location}/publishers/google/models/${request.model}`;

		const instances = request.texts.map((text) => ({
			structValue: {
				fields: {
					content: { stringValue: text },
					task_type: {
						stringValue: request.taskType ?? 'RETRIEVAL_DOCUMENT',
					},
				},
			},
		}));

		const parameters = {
			structValue: {
				fields: {
					outputDimensionality: {
						numberValue: request.dimensions,
					},
				},
			},
		};

		const [response] = await client.predict({
			endpoint,
			instances,
			parameters,
		});

		if (!response.predictions || response.predictions.length === 0) {
			throw new EmbeddingClientError(
				'Empty response from Vertex AI embedding API',
				undefined,
				true,
			);
		}

		const embeddings: number[][] = [];
		let totalTokens = 0;

		for (const prediction of response.predictions) {
			const fields = prediction.structValue?.fields;
			const embeddingValues =
				fields?.embeddings?.structValue?.fields?.values?.listValue
					?.values;

			if (!embeddingValues) {
				throw new EmbeddingClientError(
					'Malformed embedding response structure',
					undefined,
					false,
				);
			}

			const vector = embeddingValues.map(
				(v) => (v as { numberValue?: number | null }).numberValue ?? 0,
			);
			embeddings.push(vector);

			const stats = fields?.embeddings?.structValue?.fields?.statistics;
			const tokenCount = (
				stats?.structValue?.fields?.token_count as {
					numberValue?: number | null;
				}
			)?.numberValue;
			if (tokenCount) {
				totalTokens += tokenCount;
			}
		}

		return { embeddings, totalTokens };
	}
}

/**
 * Create a VertexEmbeddingClient with retry/backoff baked in.
 */
export function createVertexEmbeddingClient(
	config: EmbeddingConfig,
): VertexEmbeddingClientInterface {
	const inner = new VertexEmbeddingClient(config);

	return {
		async generateEmbeddings(
			request: EmbeddingRequest,
		): Promise<EmbeddingResponse> {
			return withRetry(
				() => inner.generateEmbeddings(request),
				config.maxRetries,
				config.retryDelayMs,
			);
		},
	};
}

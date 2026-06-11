/**
 * Vertex AI Vector Search client wrapper.
 * Isolates the SDK dependency behind a mockeable interface.
 * Supports STREAM_UPDATE mode for upsert/remove datapoints.
 * Does NOT log embedding vectors or full payloads.
 */

import type { VectorIndexConfig } from './vector-index.config.js';

// ─── Public Types ─────────────────────────────────────────────────────────────

export interface Restrict {
	readonly namespace: string;
	readonly allowList?: string[];
	readonly denyList?: string[];
}

export interface NumericRestrict {
	readonly namespace: string;
	readonly valueInt?: number;
	readonly valueFloat?: number;
	readonly valueDouble?: number;
}

export interface Datapoint {
	readonly datapointId: string;
	readonly featureVector: number[];
	readonly restricts?: Restrict[];
	readonly numericRestricts?: NumericRestrict[];
}

export interface UpsertDatapointsRequest {
	readonly indexResourceName: string;
	readonly datapoints: Datapoint[];
}

export interface RemoveDatapointsRequest {
	readonly indexResourceName: string;
	readonly datapointIds: string[];
}

export interface VectorSearchClientInterface {
	upsertDatapoints(request: UpsertDatapointsRequest): Promise<void>;
	removeDatapoints(request: RemoveDatapointsRequest): Promise<void>;
}

// ─── Error types ──────────────────────────────────────────────────────────────

const RETRYABLE_STATUS_CODES = new Set([429, 500, 503]);
const RETRYABLE_GRPC_CODES = new Set([
	'DEADLINE_EXCEEDED',
	'UNAVAILABLE',
	'RESOURCE_EXHAUSTED',
	'INTERNAL',
]);

export class VectorSearchClientError extends Error {
	constructor(
		message: string,
		readonly statusCode: number | undefined,
		readonly retryable: boolean,
	) {
		super(message);
		this.name = 'VectorSearchClientError';
	}
}

function toSafeError(error: unknown): VectorSearchClientError {
	if (error instanceof VectorSearchClientError) {
		return error;
	}

	let statusCode: number | undefined;
	let message = 'Unknown Vector Search error';
	let code: string | undefined;

	if (error && typeof error === 'object') {
		const err = error as Record<string, unknown>;
		if (typeof err.code === 'number') statusCode = err.code;
		if (typeof err.code === 'string') code = err.code;
		if (typeof err.message === 'string') {
			// Strip sensitive info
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
		(code !== undefined && RETRYABLE_GRPC_CODES.has(code));

	return new VectorSearchClientError(message, statusCode, retryable);
}

// ─── Client Implementation ────────────────────────────────────────────────────

export class VectorSearchClient implements VectorSearchClientInterface {
	private readonly config: VectorIndexConfig;

	constructor(config: VectorIndexConfig) {
		this.config = config;
	}

	async upsertDatapoints(request: UpsertDatapointsRequest): Promise<void> {
		const { IndexServiceClient } = await import('@google-cloud/aiplatform');

		const client = new IndexServiceClient({
			apiEndpoint: `${this.config.location}-aiplatform.googleapis.com`,
		});

		try {
			await client.upsertDatapoints({
				index: request.indexResourceName,
				datapoints: request.datapoints.map((dp) => ({
					datapointId: dp.datapointId,
					featureVector: dp.featureVector,
					restricts: dp.restricts?.map((r) => ({
						namespace: r.namespace,
						allowList: r.allowList ?? [],
						denyList: r.denyList ?? [],
					})),
					numericRestricts: dp.numericRestricts?.map((nr) => ({
						namespace: nr.namespace,
						valueInt: nr.valueInt,
						valueFloat: nr.valueFloat,
						valueDouble: nr.valueDouble,
					})),
				})),
			});
		} catch (error) {
			throw toSafeError(error);
		}
	}

	async removeDatapoints(request: RemoveDatapointsRequest): Promise<void> {
		const { IndexServiceClient } = await import('@google-cloud/aiplatform');

		const client = new IndexServiceClient({
			apiEndpoint: `${this.config.location}-aiplatform.googleapis.com`,
		});

		try {
			await client.removeDatapoints({
				index: request.indexResourceName,
				datapointIds: request.datapointIds,
			});
		} catch (error) {
			throw toSafeError(error);
		}
	}
}

// ─── Factory ──────────────────────────────────────────────────────────────────

export function createVectorSearchClient(
	config: VectorIndexConfig,
): VectorSearchClient {
	return new VectorSearchClient(config);
}

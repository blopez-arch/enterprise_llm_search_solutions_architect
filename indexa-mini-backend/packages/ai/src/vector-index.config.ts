/**
 * Vector Index configuration — loads Vertex AI Vector Search parameters from environment.
 */

export interface VectorIndexConfig {
	readonly projectId: string;
	readonly location: string;
	readonly indexId: string;
	readonly indexResourceName: string;
	readonly indexEndpointId: string;
	readonly indexEndpointResourceName: string;
	readonly deployedIndexId: string;
	readonly indexUpdateMethod: string;
	readonly distanceMeasureType: string;
	readonly batchSize: number;
	readonly maxChunks: number;
	readonly dryRun: boolean;
}

const REQUIRED_ENV_VARS = [
	'GCP_PROJECT_ID',
	'GCP_LOCATION',
	'INDEX_ID',
	'INDEX_RESOURCE_NAME',
	'INDEX_ENDPOINT_ID',
	'INDEX_ENDPOINT_RESOURCE_NAME',
	'DEPLOYED_INDEX_ID',
] as const;

/**
 * Load vector index configuration from environment variables.
 * Throws if required variables are missing.
 */
export function loadVectorIndexConfig(
	env: Record<string, string | undefined> = process.env,
): VectorIndexConfig {
	const missing = REQUIRED_ENV_VARS.filter((key) => !env[key]);
	if (missing.length > 0) {
		throw new Error(
			`Missing required environment variables for vector index config: ${missing.join(', ')}`,
		);
	}

	const batchSize = env.VECTOR_SYNC_BATCH_SIZE
		? parseInt(env.VECTOR_SYNC_BATCH_SIZE, 10)
		: 100;
	if (isNaN(batchSize) || batchSize <= 0) {
		throw new Error(
			`VECTOR_SYNC_BATCH_SIZE must be a positive integer, got: "${env.VECTOR_SYNC_BATCH_SIZE}"`,
		);
	}

	const maxChunks = env.VECTOR_SYNC_MAX_CHUNKS
		? parseInt(env.VECTOR_SYNC_MAX_CHUNKS, 10)
		: 0; // 0 means no limit

	return {
		projectId: env.GCP_PROJECT_ID!,
		location: env.GCP_LOCATION!,
		indexId: env.INDEX_ID!,
		indexResourceName: env.INDEX_RESOURCE_NAME!,
		indexEndpointId: env.INDEX_ENDPOINT_ID!,
		indexEndpointResourceName: env.INDEX_ENDPOINT_RESOURCE_NAME!,
		deployedIndexId: env.DEPLOYED_INDEX_ID!,
		indexUpdateMethod: env.INDEX_UPDATE_METHOD ?? 'STREAM_UPDATE',
		distanceMeasureType:
			env.DISTANCE_MEASURE_TYPE ?? 'DOT_PRODUCT_DISTANCE',
		batchSize,
		maxChunks: isNaN(maxChunks) ? 0 : maxChunks,
		dryRun: env.VECTOR_SYNC_DRY_RUN === 'true',
	};
}

/**
 * Embedding configuration — loads Vertex AI embedding parameters from environment.
 */

export interface EmbeddingConfig {
	readonly projectId: string;
	readonly location: string;
	readonly model: string;
	readonly dimensions: number;
	readonly batchSize: number;
	readonly maxRetries: number;
	readonly retryDelayMs: number;
	readonly timeoutMs: number;
}

const REQUIRED_ENV_VARS = [
	'GCP_PROJECT_ID',
	'VERTEX_AI_LOCATION',
	'EMBEDDING_MODEL',
	'EMBEDDING_DIMENSIONS',
] as const;

/**
 * Load embedding configuration from environment variables.
 * Throws if required variables are missing or invalid.
 */
export function loadEmbeddingConfig(
	env: Record<string, string | undefined> = process.env,
): EmbeddingConfig {
	const missing = REQUIRED_ENV_VARS.filter((key) => !env[key]);
	if (missing.length > 0) {
		throw new Error(
			`Missing required environment variables for embedding config: ${missing.join(', ')}`,
		);
	}

	const dimensions = parseInt(env.EMBEDDING_DIMENSIONS!, 10);
	if (isNaN(dimensions) || dimensions <= 0) {
		throw new Error(
			`EMBEDDING_DIMENSIONS must be a positive integer, got: "${env.EMBEDDING_DIMENSIONS}"`,
		);
	}

	const batchSize = env.EMBEDDING_BATCH_SIZE
		? parseInt(env.EMBEDDING_BATCH_SIZE, 10)
		: 100;
	if (isNaN(batchSize) || batchSize <= 0) {
		throw new Error(
			`EMBEDDING_BATCH_SIZE must be a positive integer, got: "${env.EMBEDDING_BATCH_SIZE}"`,
		);
	}

	return {
		projectId: env.GCP_PROJECT_ID!,
		location: env.VERTEX_AI_LOCATION!,
		model: env.EMBEDDING_MODEL!,
		dimensions,
		batchSize,
		maxRetries: env.EMBEDDING_MAX_RETRIES
			? parseInt(env.EMBEDDING_MAX_RETRIES, 10)
			: 3,
		retryDelayMs: env.EMBEDDING_RETRY_DELAY_MS
			? parseInt(env.EMBEDDING_RETRY_DELAY_MS, 10)
			: 1000,
		timeoutMs: env.EMBEDDING_TIMEOUT_MS
			? parseInt(env.EMBEDDING_TIMEOUT_MS, 10)
			: 30_000,
	};
}

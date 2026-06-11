import type { SemanticSearchConfig } from './semantic-search.types.js';

const REQUIRED_ENV_VARS = [
	['VERTEX_AI_PROJECT_ID', 'GCP_PROJECT_ID'],
	['VERTEX_AI_EMBEDDING_MODEL', 'EMBEDDING_MODEL'],
	['VERTEX_AI_EMBEDDING_DIMENSION', 'EMBEDDING_DIMENSIONS'],
	[
		'VECTOR_SEARCH_INDEX_ENDPOINT_RESOURCE_NAME',
		'INDEX_ENDPOINT_RESOURCE_NAME',
	],
	['VECTOR_SEARCH_INDEX_ENDPOINT_ID', 'INDEX_ENDPOINT_ID'],
	['VECTOR_SEARCH_DEPLOYED_INDEX_ID', 'DEPLOYED_INDEX_ID'],
] as const;

function firstEnv(
	env: Record<string, string | undefined>,
	...keys: readonly string[]
): string | undefined {
	return keys
		.map((key) => env[key])
		.find((value) => value && value.length > 0);
}

function requireEnv(
	env: Record<string, string | undefined>,
	primary: string,
	fallback: string,
): string {
	const value = firstEnv(env, primary, fallback);
	if (!value) {
		throw new Error(`Missing required env var ${primary} or ${fallback}`);
	}
	return value;
}

function parsePositiveInteger(
	value: string | undefined,
	name: string,
	defaultValue: number,
): number {
	if (!value) return defaultValue;
	const parsed = Number.parseInt(value, 10);
	if (!Number.isInteger(parsed) || parsed <= 0) {
		throw new Error(`Invalid ${name}: "${value}"`);
	}
	return parsed;
}

export function loadSemanticSearchConfig(
	env: Record<string, string | undefined> = process.env,
): SemanticSearchConfig {
	for (const [primary, fallback] of REQUIRED_ENV_VARS) {
		requireEnv(env, primary, fallback);
	}

	const topKDefault = parsePositiveInteger(
		env.SEMANTIC_SEARCH_TOP_K_DEFAULT,
		'SEMANTIC_SEARCH_TOP_K_DEFAULT',
		20,
	);
	const topKMax = parsePositiveInteger(
		env.SEMANTIC_SEARCH_TOP_K_MAX,
		'SEMANTIC_SEARCH_TOP_K_MAX',
		100,
	);
	if (topKDefault > topKMax) {
		throw new Error(
			'SEMANTIC_SEARCH_TOP_K_DEFAULT cannot exceed SEMANTIC_SEARCH_TOP_K_MAX',
		);
	}

	return {
		projectId: requireEnv(env, 'VERTEX_AI_PROJECT_ID', 'GCP_PROJECT_ID'),
		location:
			firstEnv(env, 'VERTEX_AI_LOCATION', 'GCP_LOCATION') ??
			'us-central1',
		modelId: requireEnv(
			env,
			'VERTEX_AI_EMBEDDING_MODEL',
			'EMBEDDING_MODEL',
		),
		embeddingDimension: parsePositiveInteger(
			firstEnv(
				env,
				'VERTEX_AI_EMBEDDING_DIMENSION',
				'EMBEDDING_DIMENSIONS',
			),
			'VERTEX_AI_EMBEDDING_DIMENSION',
			0,
		),
		indexEndpointId: requireEnv(
			env,
			'VECTOR_SEARCH_INDEX_ENDPOINT_ID',
			'INDEX_ENDPOINT_ID',
		),
		indexEndpointResourceName: requireEnv(
			env,
			'VECTOR_SEARCH_INDEX_ENDPOINT_RESOURCE_NAME',
			'INDEX_ENDPOINT_RESOURCE_NAME',
		),
		deployedIndexId: requireEnv(
			env,
			'VECTOR_SEARCH_DEPLOYED_INDEX_ID',
			'DEPLOYED_INDEX_ID',
		),
		topKDefault,
		topKMax,
		timeoutMs: parsePositiveInteger(
			env.SEMANTIC_SEARCH_TIMEOUT_MS,
			'SEMANTIC_SEARCH_TIMEOUT_MS',
			15000,
		),
	};
}

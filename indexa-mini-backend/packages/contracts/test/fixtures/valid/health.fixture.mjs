/**
 * Valid health/readiness contract fixtures.
 * Covers: healthy response, degraded readiness with dependency issues.
 */

/** A healthy health probe response. */
export const validHealthResponse = {
	status: 'ok',
	version: '0.1.0',
	timestamp: '2025-11-15T10:00:00.000Z',
	uptimeSeconds: 86400,
};

/** A fully ready readiness response. */
export const validReadinessReady = {
	ready: true,
	status: 'ready',
	dependencies: [
		{ name: 'postgresql', status: 'healthy', latencyMs: 5, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'redis', status: 'healthy', latencyMs: 2, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'google_drive', status: 'healthy', latencyMs: 120, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'vertex_embeddings', status: 'healthy', latencyMs: 85, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'vertex_vector_search', status: 'healthy', latencyMs: 45, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'pubsub', status: 'healthy', latencyMs: 15, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'contracts', status: 'healthy', latencyMs: 1, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
	],
	version: '0.1.0',
	timestamp: '2025-11-15T10:00:00.000Z',
	totalCheckDurationMs: 273,
};

/** A degraded readiness response — embedding service is slow. */
export const validReadinessDegraded = {
	ready: true,
	status: 'degraded',
	dependencies: [
		{ name: 'postgresql', status: 'healthy', latencyMs: 8, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'redis', status: 'healthy', latencyMs: 3, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'google_drive', status: 'healthy', latencyMs: 150, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{
			name: 'vertex_embeddings',
			status: 'degraded',
			latencyMs: 4500,
			message: 'Response time exceeds 4s threshold',
			lastCheckedAt: '2025-11-15T10:00:00.000Z',
		},
		{ name: 'vertex_vector_search', status: 'healthy', latencyMs: 50, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'pubsub', status: 'healthy', latencyMs: 20, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'contracts', status: 'healthy', latencyMs: 1, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
	],
	version: '0.1.0',
	timestamp: '2025-11-15T10:00:00.000Z',
	totalCheckDurationMs: 4732,
};

/** A not-ready readiness response — database is down. */
export const validReadinessNotReady = {
	ready: false,
	status: 'not_ready',
	dependencies: [
		{
			name: 'postgresql',
			status: 'unhealthy',
			latencyMs: 5000,
			message: 'Connection pool exhausted, all connections timed out',
			lastCheckedAt: '2025-11-15T10:00:00.000Z',
		},
		{ name: 'redis', status: 'healthy', latencyMs: 2, lastCheckedAt: '2025-11-15T10:00:00.000Z' },
		{ name: 'vertex_embeddings', status: 'unknown', message: 'Check skipped due to critical dependency failure', lastCheckedAt: '2025-11-15T10:00:00.000Z' },
	],
	version: '0.1.0',
	timestamp: '2025-11-15T10:00:00.000Z',
	totalCheckDurationMs: 5010,
};

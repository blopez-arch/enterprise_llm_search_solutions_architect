/**
 * Invalid health/readiness contract fixtures.
 */

/** HealthResponse missing timestamp. */
export const invalidHealthNoTimestamp = {
	payload: {
		status: 'ok',
		version: '0.1.0',
		// timestamp is missing
		uptimeSeconds: 3600,
	},
	expectedError: 'timestamp is required',
	missingField: 'timestamp',
};

/** HealthResponse with invalid status value. */
export const invalidHealthBadStatus = {
	payload: {
		status: 'super_healthy',
		version: '0.1.0',
		timestamp: '2025-01-01T00:00:00.000Z',
		uptimeSeconds: 3600,
	},
	expectedError: 'status must be one of: ok, degraded, unhealthy',
	invalidField: 'status',
};

/** ReadinessResponse missing ready field. */
export const invalidReadinessNoReady = {
	payload: {
		// ready is missing
		status: 'ready',
		dependencies: [],
		version: '0.1.0',
		timestamp: '2025-01-01T00:00:00.000Z',
		totalCheckDurationMs: 100,
	},
	expectedError: 'ready is required',
	missingField: 'ready',
};

/** ReadinessResponse with invalid dependency name. */
export const invalidReadinessBadDependency = {
	payload: {
		ready: true,
		status: 'ready',
		dependencies: [
			{ name: 'mysql', status: 'healthy', latencyMs: 5 },
		],
		version: '0.1.0',
		timestamp: '2025-01-01T00:00:00.000Z',
		totalCheckDurationMs: 5,
	},
	expectedError: 'dependency name must be a valid DependencyName',
	invalidField: 'dependencies[0].name',
};

/** ReadinessResponse with invalid dependency health state. */
export const invalidReadinessBadHealth = {
	payload: {
		ready: true,
		status: 'ready',
		dependencies: [
			{ name: 'postgresql', status: 'broken', latencyMs: 5 },
		],
		version: '0.1.0',
		timestamp: '2025-01-01T00:00:00.000Z',
		totalCheckDurationMs: 5,
	},
	expectedError: 'dependency status must be a valid DependencyHealth',
	invalidField: 'dependencies[0].status',
};

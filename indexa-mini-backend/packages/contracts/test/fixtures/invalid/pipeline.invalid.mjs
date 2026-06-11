/**
 * Invalid pipeline contract fixtures.
 */

/** Pipeline job with invalid status. */
export const invalidPipelineJobBadStatus = {
	payload: {
		jobRunId: 'job_INVALID_STATUS',
		correlationId: 'corr_invalid_001',
		tenantId: 'tenant_test',
		jobType: 'extraction',
		status: 'UNKNOWN_STATUS',
		queuedAt: '2025-01-01T00:00:00.000Z',
		startedAt: '2025-01-01T00:00:01.000Z',
		completedAt: null,
		counters: { total: 10, processed: 0, failed: 0, skipped: 0, retried: 0 },
		actor: 'worker-1',
		integration: 'document_ai',
		attemptNumber: 1,
		maxAttempts: 3,
	},
	expectedError: 'status must be a valid PipelineJobStatus',
	invalidField: 'status',
};

/** Pipeline job with invalid jobType. */
export const invalidPipelineJobBadType = {
	payload: {
		jobRunId: 'job_INVALID_TYPE',
		correlationId: 'corr_invalid_002',
		tenantId: 'tenant_test',
		jobType: 'invalid_type',
		status: 'QUEUED',
		queuedAt: '2025-01-01T00:00:00.000Z',
		startedAt: null,
		completedAt: null,
		counters: { total: 0, processed: 0, failed: 0, skipped: 0, retried: 0 },
		actor: 'worker-2',
		integration: 'google_drive',
		attemptNumber: 1,
		maxAttempts: 3,
	},
	expectedError: 'jobType must be a valid PipelineJobType',
	invalidField: 'jobType',
};

/** Pipeline job missing correlationId. */
export const invalidPipelineJobNoCorrelation = {
	payload: {
		jobRunId: 'job_INVALID_NO_CORR',
		// correlationId is missing
		tenantId: 'tenant_test',
		jobType: 'discovery',
		status: 'RUNNING',
		queuedAt: '2025-01-01T00:00:00.000Z',
		startedAt: '2025-01-01T00:00:02.000Z',
		completedAt: null,
		counters: { total: 50, processed: 10, failed: 0, skipped: 0, retried: 0 },
		actor: 'worker-3',
		integration: 'google_drive',
		attemptNumber: 1,
		maxAttempts: 3,
	},
	expectedError: 'correlationId is required',
	missingField: 'correlationId',
};

/** Stage transition with invalid fromStatus/toStatus. */
export const invalidStageTransitionBadStatuses = {
	payload: {
		correlationId: 'corr_invalid_003',
		documentId: 'doc_valid123',
		fromStatus: 'NOT_A_STATUS',
		toStatus: 'ALSO_NOT_A_STATUS',
		transitionedAt: '2025-01-01T00:00:00.000Z',
		actor: 'worker-4',
	},
	expectedError: 'fromStatus and toStatus must be valid DocumentProcessingStatus values',
	invalidField: 'fromStatus',
};

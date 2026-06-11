/**
 * Invalid dead-letter contract fixtures.
 */

/** DeadLetterRecord missing correlationId. */
export const invalidDeadLetterNoCorrelation = {
	payload: {
		deadLetterId: 'dl_INVALID_NO_CORR',
		entityType: 'DOCUMENT',
		entityId: 'doc_test_123',
		jobRunId: 'job_test_123',
		// correlationId is missing
		pipelineStage: 'extraction',
		integration: 'document_ai',
		statusAtFailure: 'EXTRACTING',
		errorCode: 'DOCUMENT_AI_ERROR',
		safeErrorMessage: 'Service unavailable.',
		attemptCount: 1,
		lastRetryAction: 'dead_letter',
		firstSeenAt: '2025-01-01T00:00:00.000Z',
		lastSeenAt: '2025-01-01T00:00:00.000Z',
		nextAction: 'MANUAL_REVIEW',
		severity: 'HIGH',
		ownerArea: 'backend',
	},
	expectedError: 'correlationId is required',
	missingField: 'correlationId',
};

/** DeadLetterRecord with invalid entityType. */
export const invalidDeadLetterBadEntityType = {
	payload: {
		deadLetterId: 'dl_INVALID_BAD_ENTITY',
		entityType: 'UNKNOWN_ENTITY',
		entityId: 'test_123',
		jobRunId: 'job_test_456',
		correlationId: 'corr_test_456',
		pipelineStage: 'indexing',
		integration: 'vertex_vector_search',
		statusAtFailure: 'INDEXING',
		errorCode: 'SERVICE_UNAVAILABLE',
		safeErrorMessage: 'Index unavailable.',
		attemptCount: 2,
		lastRetryAction: 'retry',
		firstSeenAt: '2025-01-01T00:00:00.000Z',
		lastSeenAt: '2025-01-01T00:01:00.000Z',
		nextAction: 'RETRY_LATER',
		severity: 'MEDIUM',
		ownerArea: 'infra',
	},
	expectedError: 'entityType must be a valid DeadLetterEntityType',
	invalidField: 'entityType',
};

/** DeadLetterRecord with invalid severity. */
export const invalidDeadLetterBadSeverity = {
	payload: {
		deadLetterId: 'dl_INVALID_BAD_SEV',
		entityType: 'CHUNK',
		entityId: 'chk_test_789',
		jobRunId: 'job_test_789',
		correlationId: 'corr_test_789',
		pipelineStage: 'embedding',
		integration: 'vertex_embeddings',
		statusAtFailure: 'EMBEDDING',
		errorCode: 'EMBEDDING_SERVICE_ERROR',
		safeErrorMessage: 'Quota exceeded.',
		attemptCount: 5,
		lastRetryAction: 'dead_letter',
		firstSeenAt: '2025-01-01T00:00:00.000Z',
		lastSeenAt: '2025-01-01T00:30:00.000Z',
		nextAction: 'FIX_INFRA',
		severity: 'EXTREME',
		ownerArea: 'infra',
	},
	expectedError: 'severity must be a valid DeadLetterSeverity',
	invalidField: 'severity',
};

/** DeadLetterRecord with invalid pipelineStage. */
export const invalidDeadLetterBadStage = {
	payload: {
		deadLetterId: 'dl_INVALID_BAD_STAGE',
		entityType: 'JOB',
		entityId: 'job_test_999',
		jobRunId: 'job_test_999',
		correlationId: 'corr_test_999',
		pipelineStage: 'magic_processing',
		integration: 'google_drive',
		statusAtFailure: 'DISCOVERED',
		errorCode: 'DRIVE_ACCESS_ERROR',
		safeErrorMessage: 'Access denied.',
		attemptCount: 1,
		lastRetryAction: 'dead_letter',
		firstSeenAt: '2025-01-01T00:00:00.000Z',
		lastSeenAt: '2025-01-01T00:00:00.000Z',
		nextAction: 'MANUAL_REVIEW',
		severity: 'HIGH',
		ownerArea: 'backend',
	},
	expectedError: 'pipelineStage must be a valid PipelineJobType',
	invalidField: 'pipelineStage',
};

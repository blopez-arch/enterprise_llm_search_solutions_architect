/**
 * Valid pipeline contract fixtures.
 * Covers: successful job run, stage transition, dead-letter-bound run.
 */

/** A successful discovery pipeline job run. */
export const validPipelineJobSuccess = {
	jobRunId: 'job_01SUCCESS000000000',
	correlationId: 'corr_01DISC0000000000000',
	tenantId: 'tenant_virttum_main',
	jobType: 'discovery',
	status: 'SUCCEEDED',
	queuedAt: '2025-11-15T08:00:00.000Z',
	startedAt: '2025-11-15T08:00:05.000Z',
	completedAt: '2025-11-15T08:05:30.000Z',
	counters: {
		total: 150,
		processed: 142,
		failed: 3,
		skipped: 5,
		retried: 0,
	},
	actor: 'indexa-ingestion-worker-abc123',
	integration: 'google_drive',
	attemptNumber: 1,
	maxAttempts: 3,
};

/** A pipeline job that was retried and eventually dead-lettered. */
export const validPipelineJobDeadLettered = {
	jobRunId: 'job_02DEADLETTER000000',
	correlationId: 'corr_02EXTRACT000000000',
	tenantId: 'tenant_virttum_main',
	jobType: 'extraction',
	status: 'DEAD_LETTERED',
	queuedAt: '2025-11-15T09:00:00.000Z',
	startedAt: '2025-11-15T09:00:02.000Z',
	completedAt: '2025-11-15T09:01:45.000Z',
	counters: {
		total: 1,
		processed: 0,
		failed: 1,
		skipped: 0,
		retried: 3,
	},
	actor: 'indexa-ingestion-worker-def456',
	integration: 'document_ai',
	safeErrorMessage: 'Document AI returned 503 Service Unavailable after 3 retries',
	rawErrorRef: 'log:projects/indexa-mini/logs/ingestion/2025-11-15/extraction-err-02',
	attemptNumber: 3,
	maxAttempts: 3,
};

/** A stage transition: document moved from DISCOVERED to QUEUED_FOR_EXTRACTION. */
export const validStageTransition = {
	correlationId: 'corr_01DISC0000000000000',
	jobRunId: 'job_01SUCCESS000000000',
	documentId: 'doc_01HXYZ1234567890ABCDEF',
	fromStatus: 'DISCOVERED',
	toStatus: 'QUEUED_FOR_EXTRACTION',
	transitionedAt: '2025-11-15T08:05:30.000Z',
	actor: 'indexa-ingestion-worker-abc123',
	reason: 'Discovery completed, document eligible for extraction',
};

/** A stage transition at chunk level. */
export const validChunkStageTransition = {
	correlationId: 'corr_03CHUNK0000000000000',
	jobRunId: 'job_03CHUNKING00000000',
	documentId: 'doc_03INDEXED00000000000',
	chunkId: 'chk_02EMBED000000000000',
	fromStatus: 'CHUNKED',
	toStatus: 'QUEUED_FOR_EMBEDDING',
	transitionedAt: '2025-03-15T10:45:00.000Z',
	actor: 'indexa-ingestion-worker-ghi789',
};

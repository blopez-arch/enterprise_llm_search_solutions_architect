/**
 * Valid dead-letter contract fixtures.
 * Covers: Document AI extraction failure, retry-exhausted scenario.
 */

/** A dead-letter record from a Document AI extraction failure. */
export const validDeadLetterExtraction = {
	deadLetterId: 'dl_01EXTRACT_FAIL_00000',
	entityType: 'DOCUMENT',
	entityId: 'doc_01HXYZ1234567890ABCDEF',
	documentId: 'doc_01HXYZ1234567890ABCDEF',
	driveFileId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms',
	jobRunId: 'job_02DEADLETTER000000',
	correlationId: 'corr_02EXTRACT000000000',
	pipelineStage: 'extraction',
	integration: 'document_ai',
	statusAtFailure: 'EXTRACTING',
	errorCode: 'DOCUMENT_AI_ERROR',
	safeErrorMessage: 'Document AI returned 503 Service Unavailable. PDF may be corrupt or exceed size limits.',
	rawErrorRef: 'log:projects/indexa-mini/logs/ingestion/2025-11-15/extraction-err-02',
	attemptCount: 3,
	lastRetryAction: 'dead_letter',
	firstSeenAt: '2025-11-15T09:00:02.000Z',
	lastSeenAt: '2025-11-15T09:01:45.000Z',
	nextAction: 'MANUAL_REVIEW',
	severity: 'HIGH',
	ownerArea: 'backend',
};

/** A dead-letter record from a chunk embedding failure. */
export const validDeadLetterEmbedding = {
	deadLetterId: 'dl_02EMBED_FAIL_000000',
	entityType: 'CHUNK',
	entityId: 'chk_99FAILED000000000000',
	documentId: 'doc_03INDEXED00000000000',
	chunkId: 'chk_99FAILED000000000000',
	jobRunId: 'job_04EMBEDDING0000000',
	correlationId: 'corr_04EMBED0000000000000',
	pipelineStage: 'embedding',
	integration: 'vertex_embeddings',
	statusAtFailure: 'EMBEDDING',
	errorCode: 'EMBEDDING_SERVICE_ERROR',
	safeErrorMessage: 'Vertex AI Embeddings quota exceeded for project indexa-mini.',
	rawErrorRef: 'log:projects/indexa-mini/logs/embedding/2025-11-15/quota-exceeded-04',
	attemptCount: 5,
	lastRetryAction: 'dead_letter',
	firstSeenAt: '2025-11-15T11:00:00.000Z',
	lastSeenAt: '2025-11-15T11:30:00.000Z',
	nextAction: 'FIX_INFRA',
	severity: 'CRITICAL',
	ownerArea: 'infra',
};

/** A dead-letter with minimal optional fields. */
export const validDeadLetterMinimal = {
	deadLetterId: 'dl_03MINIMAL_00000000',
	entityType: 'JOB',
	entityId: 'job_05INDEXING00000000',
	jobRunId: 'job_05INDEXING00000000',
	correlationId: 'corr_05INDEX0000000000000',
	pipelineStage: 'indexing',
	integration: 'vertex_vector_search',
	statusAtFailure: 'INDEXING',
	errorCode: 'SERVICE_UNAVAILABLE',
	safeErrorMessage: 'Vector Search index endpoint not responding.',
	attemptCount: 2,
	lastRetryAction: 'retry',
	firstSeenAt: '2025-11-15T12:00:00.000Z',
	lastSeenAt: '2025-11-15T12:05:00.000Z',
	nextAction: 'RETRY_LATER',
	severity: 'MEDIUM',
	ownerArea: 'infra',
};

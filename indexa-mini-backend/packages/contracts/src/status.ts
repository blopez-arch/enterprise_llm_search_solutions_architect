/**
 * Base status types for pipeline and entity lifecycle tracking.
 */

/** Generic processing status for pipeline stages. */
export type ProcessingStatus =
	| 'pending'
	| 'in_progress'
	| 'completed'
	| 'failed'
	| 'cancelled';

/**
 * Full document pipeline status.
 * Tracks the document through every stage: discovery → extraction → chunking → embedding → indexing.
 */
export type DocumentProcessingStatus =
	| 'DISCOVERED'
	| 'QUEUED_FOR_EXTRACTION'
	| 'EXTRACTING'
	| 'EXTRACTED'
	| 'EXTRACTION_FAILED'
	| 'QUEUED_FOR_CHUNKING'
	| 'CHUNKING'
	| 'CHUNKED'
	| 'QUEUED_FOR_EMBEDDING'
	| 'EMBEDDING'
	| 'EMBEDDED'
	| 'EMBEDDING_FAILED'
	| 'QUEUED_FOR_INDEXING'
	| 'INDEXING'
	| 'INDEXED'
	| 'INDEXING_FAILED'
	| 'STALE'
	| 'DELETED_FROM_SOURCE'
	| 'SKIPPED_UNSUPPORTED_TYPE';

/** All valid pipeline status values as a readonly array for runtime validation. */
export const DOCUMENT_PROCESSING_STATUSES: readonly DocumentProcessingStatus[] =
	[
		'DISCOVERED',
		'QUEUED_FOR_EXTRACTION',
		'EXTRACTING',
		'EXTRACTED',
		'EXTRACTION_FAILED',
		'QUEUED_FOR_CHUNKING',
		'CHUNKING',
		'CHUNKED',
		'QUEUED_FOR_EMBEDDING',
		'EMBEDDING',
		'EMBEDDED',
		'EMBEDDING_FAILED',
		'QUEUED_FOR_INDEXING',
		'INDEXING',
		'INDEXED',
		'INDEXING_FAILED',
		'STALE',
		'DELETED_FROM_SOURCE',
		'SKIPPED_UNSUPPORTED_TYPE',
	] as const;

/** Simplified document lifecycle status (legacy/convenience alias). */
export type DocumentStatus =
	| 'uploaded'
	| 'discovered'
	| 'extracting'
	| 'extracted'
	| 'chunking'
	| 'chunked'
	| 'embedding'
	| 'embedded'
	| 'indexing'
	| 'indexed'
	| 'failed'
	| 'archived';

/** Job run outcome (legacy convenience alias). */
export type JobRunStatus =
	| 'queued'
	| 'running'
	| 'succeeded'
	| 'failed'
	| 'cancelled'
	| 'timed_out';

// ─── PipelineJobStatus ──────────────────────────────────────────────────────────
/**
 * Full pipeline job execution status.
 * Covers the complete lifecycle of a pipeline job including retry and dead-letter states.
 */
export type PipelineJobStatus =
	| 'QUEUED'
	| 'RUNNING'
	| 'SUCCEEDED'
	| 'FAILED'
	| 'RETRYING'
	| 'DEAD_LETTERED'
	| 'CANCELLED';

/** All valid pipeline job status values for runtime validation. */
export const PIPELINE_JOB_STATUSES: readonly PipelineJobStatus[] = [
	'QUEUED',
	'RUNNING',
	'SUCCEEDED',
	'FAILED',
	'RETRYING',
	'DEAD_LETTERED',
	'CANCELLED',
] as const;

// ─── EmbeddingCacheStatus ───────────────────────────────────────────────────────
/**
 * Status of an embedding cache entry.
 * Determines whether a cached embedding can be reused or must be regenerated.
 */
export type EmbeddingCacheStatus =
	| 'VALID'
	| 'STALE'
	| 'INVALIDATED'
	| 'EXPIRED';

/** All valid embedding cache status values for runtime validation. */
export const EMBEDDING_CACHE_STATUSES: readonly EmbeddingCacheStatus[] = [
	'VALID',
	'STALE',
	'INVALIDATED',
	'EXPIRED',
] as const;

// ─── VectorIndexEntryStatus ─────────────────────────────────────────────────────
/**
 * Status of a vector index entry in Vertex AI Vector Search.
 * Tracks whether an indexed vector is current, stale, or has failed.
 */
export type VectorIndexEntryStatus =
	| 'ACTIVE'
	| 'STALE'
	| 'REMOVED'
	| 'INDEXING_FAILED';

/** All valid vector index entry status values for runtime validation. */
export const VECTOR_INDEX_ENTRY_STATUSES: readonly VectorIndexEntryStatus[] = [
	'ACTIVE',
	'STALE',
	'REMOVED',
	'INDEXING_FAILED',
] as const;

/**
 * Pipeline job execution contracts.
 * Defines types for orchestrating discovery, extraction, chunking, embedding,
 * indexing, invalidation, and retry jobs without coupling to infrastructure.
 */

import type {
	JobRunId,
	CorrelationId,
	TenantId,
	DocumentId,
	ChunkId,
} from './ids.js';
import type { ISODateTime } from './timestamps.js';
import type { PipelineJobStatus, DocumentProcessingStatus } from './status.js';

// ─── PipelineJobType ────────────────────────────────────────────────────────────
/**
 * Enumeration of pipeline job types.
 * Each represents a distinct processing stage that can run independently.
 */
export type PipelineJobType =
	| 'discovery'
	| 'extraction'
	| 'chunking'
	| 'embedding'
	| 'indexing'
	| 'invalidation'
	| 'retry';

/** All valid pipeline job types for runtime validation. */
export const PIPELINE_JOB_TYPES: readonly PipelineJobType[] = [
	'discovery',
	'extraction',
	'chunking',
	'embedding',
	'indexing',
	'invalidation',
	'retry',
] as const;

// ─── IntegrationSource ──────────────────────────────────────────────────────────
/**
 * External integration or internal component that can produce errors.
 * Used for error attribution and dead-letter classification.
 */
export type IntegrationSource =
	| 'google_drive'
	| 'document_ai'
	| 'text_extractor'
	| 'normalization'
	| 'chunking'
	| 'vertex_embeddings'
	| 'vertex_vector_search'
	| 'postgresql'
	| 'search_api';

/** All valid integration source values for runtime validation. */
export const INTEGRATION_SOURCES: readonly IntegrationSource[] = [
	'google_drive',
	'document_ai',
	'text_extractor',
	'normalization',
	'chunking',
	'vertex_embeddings',
	'vertex_vector_search',
	'postgresql',
	'search_api',
] as const;

// ─── PipelineJobCounters ────────────────────────────────────────────────────────
/**
 * Counters for tracking job progress and outcomes.
 * Every job run tracks how many items were processed, failed, skipped, or retried.
 */
export interface PipelineJobCounters {
	/** Total items the job attempted to process. */
	readonly total: number;
	/** Items successfully processed. */
	readonly processed: number;
	/** Items that failed processing. */
	readonly failed: number;
	/** Items skipped (unsupported, already processed, etc.). */
	readonly skipped: number;
	/** Items sent to retry queue. */
	readonly retried: number;
}

// ─── PipelineJobRun ─────────────────────────────────────────────────────────────
/**
 * Represents a concrete execution of a pipeline job.
 * This is the operational record for observability and troubleshooting.
 */
export interface PipelineJobRun {
	/** Unique identifier for this job execution. */
	readonly jobRunId: JobRunId;
	/** Correlation ID linking this run to the originating request. */
	readonly correlationId: CorrelationId;
	/** Tenant context for multi-tenant isolation. */
	readonly tenantId: TenantId;
	/** Type of pipeline job being executed. */
	readonly jobType: PipelineJobType;
	/** Current execution status. */
	readonly status: PipelineJobStatus;
	/** When the job was queued. */
	readonly queuedAt: ISODateTime;
	/** When the job started executing (null if still queued). */
	readonly startedAt: ISODateTime | null;
	/** When the job completed (null if still running). */
	readonly completedAt: ISODateTime | null;
	/** Processing counters by outcome. */
	readonly counters: PipelineJobCounters;
	/** Technical actor that executed the job (e.g. Cloud Run Job name, worker ID). */
	readonly actor: string;
	/** Integration source this job primarily interacts with. */
	readonly integration: IntegrationSource;
	/** Human-safe error message if the job failed (no sensitive data). */
	readonly safeErrorMessage?: string;
	/** Reference to detailed error log (not the raw error itself). */
	readonly rawErrorRef?: string;
	/** Attempt number (1-based). */
	readonly attemptNumber: number;
	/** Maximum attempts allowed by the retry policy. */
	readonly maxAttempts: number;
}

// ─── PipelineStageTransition ────────────────────────────────────────────────────
/**
 * Records a state transition for a document or chunk within the pipeline.
 * Every status change must be auditable.
 */
export interface PipelineStageTransition {
	/** Correlation ID for traceability. */
	readonly correlationId: CorrelationId;
	/** Job run that triggered this transition (if applicable). */
	readonly jobRunId?: JobRunId;
	/** Document affected by the transition. */
	readonly documentId: DocumentId;
	/** Chunk affected (if transition is at chunk level). */
	readonly chunkId?: ChunkId;
	/** Previous pipeline status. */
	readonly fromStatus: DocumentProcessingStatus;
	/** New pipeline status. */
	readonly toStatus: DocumentProcessingStatus;
	/** When the transition occurred. */
	readonly transitionedAt: ISODateTime;
	/** Technical actor responsible for the transition. */
	readonly actor: string;
	/** Optional reason or context for the transition. */
	readonly reason?: string;
}

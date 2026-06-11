/**
 * Ingestion request/response contracts.
 * Defines the stable interface between API/admin/jobs and the discovery process.
 * Allows triggering controlled ingestions by source, folder, document, dry-run,
 * reindex, or retry without exposing internal infrastructure details.
 */

import type { CorrelationId, TenantId, DocumentId, JobRunId } from './ids.js';
import type { ISODateTime } from './timestamps.js';
import type { PipelineJobType } from './pipeline.js';

// ─── IngestMode ─────────────────────────────────────────────────────────────────
/**
 * Mode of ingestion execution.
 * Controls whether the pipeline runs fully, incrementally, or in preview mode.
 */
export type IngestMode =
	| 'full'
	| 'incremental'
	| 'dry_run'
	| 'reindex'
	| 'retry';

/** All valid ingest modes for runtime validation. */
export const INGEST_MODES: readonly IngestMode[] = [
	'full',
	'incremental',
	'dry_run',
	'reindex',
	'retry',
] as const;

// ─── IngestSourceRef ────────────────────────────────────────────────────────────
/**
 * Reference to the ingestion source.
 * Identifies what to ingest: a Drive folder, a specific file, or a retry scope.
 */
export interface IngestSourceRef {
	/** Source type identifier. */
	readonly type: 'google_drive_folder' | 'google_drive_file' | 'retry_scope';
	/** Drive folder ID, file ID, or retry scope identifier. */
	readonly sourceId: string;
	/** Human-readable label for the source (e.g. folder name). */
	readonly label?: string;
	/** Optional path within the shared drive. */
	readonly drivePath?: string;
}

// ─── IngestRequest ──────────────────────────────────────────────────────────────
/**
 * Request to start an ingestion process.
 * This is the entry point for triggering pipeline activity.
 */
export interface IngestRequest {
	/** Correlation ID for end-to-end tracing. */
	readonly correlationId: CorrelationId;
	/** Tenant scope. */
	readonly tenantId: TenantId;
	/** Source reference (what to ingest). */
	readonly source: IngestSourceRef;
	/** Ingestion mode. */
	readonly mode: IngestMode;
	/** Optional: limit to specific document IDs (for retry/reindex). */
	readonly documentIds?: readonly DocumentId[];
	/** Optional: limit to specific pipeline stages (for partial reprocessing). */
	readonly stages?: readonly PipelineJobType[];
	/** Who triggered the ingestion (user ID or system actor). */
	readonly triggeredBy: string;
	/** When the request was created. */
	readonly requestedAt: ISODateTime;
	/** Optional: max documents to process in this run. */
	readonly maxDocuments?: number;
}

// ─── IngestResponse ─────────────────────────────────────────────────────────────
/**
 * Response after accepting an ingestion request.
 * Reports what jobs were dispatched and provides tracking references.
 */
export interface IngestResponse {
	/** Correlation ID echoed from the request. */
	readonly correlationId: CorrelationId;
	/** Whether the request was accepted. */
	readonly accepted: boolean;
	/** Job run IDs dispatched by this request. */
	readonly jobRunIds: readonly JobRunId[];
	/** Total documents targeted for processing. */
	readonly totalDocumentsTargeted: number;
	/** Summary of what would happen (populated in dry_run mode). */
	readonly dryRunSummary?: IngestDryRunSummary;
	/** When the response was generated. */
	readonly respondedAt: ISODateTime;
}

// ─── IngestDryRunSummary ────────────────────────────────────────────────────────
/**
 * Summary of what an ingestion would do without actually executing.
 * Returned only when mode is `dry_run`.
 */
export interface IngestDryRunSummary {
	/** Documents that would be newly discovered. */
	readonly newDocuments: number;
	/** Documents that would be updated (checksum/modifiedTime changed). */
	readonly modifiedDocuments: number;
	/** Documents that would be marked as deleted from source. */
	readonly deletedDocuments: number;
	/** Documents that would be skipped (already up to date). */
	readonly skippedDocuments: number;
	/** Estimated jobs that would be created. */
	readonly estimatedJobs: number;
}

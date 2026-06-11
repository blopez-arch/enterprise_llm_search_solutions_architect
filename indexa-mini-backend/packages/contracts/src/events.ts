/**
 * Specialized audit event contracts for pipeline and search operations.
 *
 * These extend the base AuditEventPayload with domain-specific fields
 * for pipeline job lifecycle and search query execution.
 */

import type {
	TraceId,
	CorrelationId,
	TenantId,
	JobRunId,
	DocumentId,
} from './ids.js';
import type { ISODateTime } from './timestamps.js';
import type {
	PipelineJobType,
	IntegrationSource,
	PipelineJobCounters,
} from './pipeline.js';
import type { PipelineJobStatus } from './status.js';
import type { SearchMode } from './search.js';
import type { AccessRoleTag } from './access.js';
import type { AuditEventName, AuditActor } from './audit.js';
import type { SafeMetadata } from './safe-metadata.js';
import type { LatencyBreakdown } from './analytics.js';

// ─── PipelineAuditEvent ────────────────────────────────────────────────────────
/**
 * Audit event for pipeline job lifecycle actions.
 * Emitted by discovery, extraction, chunking, embedding, indexing,
 * retry, and dead-letter stages.
 */
export interface PipelineAuditEvent {
	/** Event name (pipeline.job.* or pipeline.error.* or pipeline.retry.*). */
	readonly eventName: AuditEventName;
	/** Distributed trace ID. */
	readonly traceId: TraceId;
	/** Correlation ID. */
	readonly correlationId: CorrelationId;
	/** Tenant scope. */
	readonly tenantId: TenantId;
	/** When the event occurred. */
	readonly timestamp: ISODateTime;
	/** Actor (job worker identity). */
	readonly actor: AuditActor;
	/** Job run reference. */
	readonly jobRunId: JobRunId;
	/** Pipeline stage/job type. */
	readonly jobType: PipelineJobType;
	/** Job status at the time of the event. */
	readonly jobStatus: PipelineJobStatus;
	/** Integration being used. */
	readonly integration: IntegrationSource;
	/** Processing counters at event time. */
	readonly counters?: PipelineJobCounters;
	/** Document affected (if document-level event). */
	readonly documentId?: DocumentId;
	/** Duration of the operation in milliseconds (if completed). */
	readonly durationMs?: number;
	/** Safe error message (if failure event). */
	readonly safeErrorMessage?: string;
	/** Attempt number (for retry events). */
	readonly attemptNumber?: number;
	/** Maximum attempts allowed. */
	readonly maxAttempts?: number;
	/** Sanitized metadata. */
	readonly metadata?: SafeMetadata;
	/** Service version. */
	readonly serviceVersion?: string;
}

// ─── SearchAuditEvent ──────────────────────────────────────────────────────────
/**
 * Audit event for search query execution.
 * Emitted after every search request completes (success or failure).
 */
export interface SearchAuditEvent {
	/** Event name: always 'search.query.executed'. */
	readonly eventName: 'search.query.executed';
	/** Distributed trace ID. */
	readonly traceId: TraceId;
	/** Correlation ID. */
	readonly correlationId: CorrelationId;
	/** Tenant scope. */
	readonly tenantId: TenantId;
	/** When the search completed. */
	readonly timestamp: ISODateTime;
	/** Actor (user who searched). */
	readonly actor: AuditActor;
	/** Search mode used. */
	readonly searchMode: SearchMode;
	/** Sanitized query (hash or truncated, never raw sensitive input). */
	readonly querySanitized: string;
	/** Number of results returned. */
	readonly resultsReturned: number;
	/** Total hits before pagination. */
	readonly totalHits: number;
	/** Response latency in milliseconds. */
	readonly latencyMs: number;
	/** Whether results came from cache. */
	readonly fromCache: boolean;
	/** Access role used for filtering. */
	readonly accessRole?: AccessRoleTag;
	/** Filters applied (category, fiscal year, etc.). */
	readonly filtersApplied?: Record<string, unknown>;
	/** Latency breakdown by stage. */
	readonly latencyBreakdown?: LatencyBreakdown;
	/** Whether the search had zero results. */
	readonly zeroResults: boolean;
	/** Sanitized metadata. */
	readonly metadata?: SafeMetadata;
	/** Service version. */
	readonly serviceVersion?: string;
}

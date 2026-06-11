/**
 * Audit event contracts for Indexa Mini.
 *
 * Centralizes event names, actor types, resource references, and the
 * base audit payload shared by all auditable actions across the pipeline.
 *
 * Rules:
 * - Never include secrets, tokens, raw stack traces, or PII in audit payloads.
 * - Every audit event must carry traceId + correlationId for observability.
 * - Event names are a closed catalogue — add new names here, not ad-hoc.
 */

import type { TraceId, CorrelationId, TenantId } from './ids.js';
import type { ISODateTime } from './timestamps.js';
import type { SafeMetadata } from './safe-metadata.js';

// ─── AuditEventName ────────────────────────────────────────────────────────────
/**
 * Closed catalogue of audit event names.
 * Every observable action in the system must use one of these names.
 */
export type AuditEventName =
	// Pipeline lifecycle
	| 'pipeline.job.started'
	| 'pipeline.job.finished'
	| 'pipeline.job.failed'
	| 'pipeline.error.detected'
	| 'pipeline.retry.scheduled'
	| 'pipeline.retry.started'
	| 'pipeline.retry.succeeded'
	| 'pipeline.retry.exhausted'
	| 'pipeline.dead_letter.created'
	| 'pipeline.document.skipped'
	| 'pipeline.document.marked_stale'
	| 'pipeline.index_entry.removed'
	// Search
	| 'search.query.executed'
	| 'search.result.opened'
	| 'search.feedback.submitted'
	// Auth
	| 'auth.login.success'
	| 'auth.login.rejected'
	| 'auth.logout'
	// Admin
	| 'admin.config.changed'
	| 'admin.job.triggered'
	| 'admin.document.retried';

/** All valid audit event names for runtime validation. */
export const AUDIT_EVENT_NAMES: readonly AuditEventName[] = [
	'pipeline.job.started',
	'pipeline.job.finished',
	'pipeline.job.failed',
	'pipeline.error.detected',
	'pipeline.retry.scheduled',
	'pipeline.retry.started',
	'pipeline.retry.succeeded',
	'pipeline.retry.exhausted',
	'pipeline.dead_letter.created',
	'pipeline.document.skipped',
	'pipeline.document.marked_stale',
	'pipeline.index_entry.removed',
	'search.query.executed',
	'search.result.opened',
	'search.feedback.submitted',
	'auth.login.success',
	'auth.login.rejected',
	'auth.logout',
	'admin.config.changed',
	'admin.job.triggered',
	'admin.document.retried',
] as const;

// ─── AuditActor ────────────────────────────────────────────────────────────────
/**
 * Who performed the auditable action.
 * Actor identity is always safe (no tokens, no full email addresses).
 */
export interface AuditActor {
	/** Actor type: human user, system process, or scheduled job. */
	readonly type: 'user' | 'system' | 'job';
	/** Safe identifier (user ID, job name, service account short name). */
	readonly id: string;
	/** Human-readable display name (optional, never email). */
	readonly displayName?: string;
	/** Role or access tag at the time of the action. */
	readonly role?: string;
}

// ─── AuditResourceRef ──────────────────────────────────────────────────────────
/**
 * Reference to the resource affected by the auditable action.
 * Identifies what was acted upon without exposing content.
 */
export interface AuditResourceRef {
	/** Resource type (document, chunk, job, query, config, index_entry). */
	readonly type:
		| 'document'
		| 'chunk'
		| 'job'
		| 'query'
		| 'config'
		| 'index_entry';
	/** Resource identifier (document ID, job run ID, etc.). */
	readonly id: string;
	/** Optional parent resource ID for hierarchy context. */
	readonly parentId?: string;
	/** Optional human-readable label (file name, job type, etc.). */
	readonly label?: string;
}

// ─── AuditAction ───────────────────────────────────────────────────────────────
/**
 * Verb categorization for the audit event.
 * Classifies the nature of the action for filtering and reporting.
 */
export type AuditAction =
	| 'create'
	| 'read'
	| 'update'
	| 'delete'
	| 'execute'
	| 'skip'
	| 'retry'
	| 'fail'
	| 'escalate'
	| 'trigger';

/** All valid audit actions for runtime validation. */
export const AUDIT_ACTIONS: readonly AuditAction[] = [
	'create',
	'read',
	'update',
	'delete',
	'execute',
	'skip',
	'retry',
	'fail',
	'escalate',
	'trigger',
] as const;

// ─── AuditEventPayload ─────────────────────────────────────────────────────────
/**
 * Base audit event payload shared by all audit events.
 * Every auditable action in the system must produce this structure.
 */
export interface AuditEventPayload {
	/** Event name from the closed catalogue. */
	readonly eventName: AuditEventName;
	/** Distributed trace identifier. */
	readonly traceId: TraceId;
	/** Correlation identifier linking related operations. */
	readonly correlationId: CorrelationId;
	/** Tenant scope for multi-tenancy. */
	readonly tenantId: TenantId;
	/** ISO 8601 timestamp when the event occurred. */
	readonly timestamp: ISODateTime;
	/** Who performed the action. */
	readonly actor: AuditActor;
	/** What was acted upon. */
	readonly resource: AuditResourceRef;
	/** Verb categorization. */
	readonly action: AuditAction;
	/** Sanitized metadata (no secrets, no PII, no raw content). */
	readonly metadata?: SafeMetadata;
	/** Service version that emitted the event. */
	readonly serviceVersion?: string;
	/** Environment (production, staging, development). */
	readonly environment?: string;
}

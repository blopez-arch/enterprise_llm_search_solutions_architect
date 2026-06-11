/**
 * Dead-letter contracts.
 * Defines how unresolvable failures are recorded for human review,
 * preserving enough evidence for diagnosis without exposing sensitive data.
 */

import type { CorrelationId, JobRunId, DocumentId, ChunkId } from './ids.js';
import type { ISODateTime } from './timestamps.js';
import type { PipelineJobType, IntegrationSource } from './pipeline.js';
import type { DocumentProcessingStatus } from './status.js';
import type { RetryDecisionAction } from './retry.js';

// ─── DeadLetterSeverity ─────────────────────────────────────────────────────────
/**
 * Severity classification for dead-letter entries.
 * Guides prioritization of manual review.
 */
export type DeadLetterSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

/** All valid dead-letter severity values for runtime validation. */
export const DEAD_LETTER_SEVERITIES: readonly DeadLetterSeverity[] = [
	'LOW',
	'MEDIUM',
	'HIGH',
	'CRITICAL',
] as const;

// ─── DeadLetterNextAction ───────────────────────────────────────────────────────
/**
 * Recommended next action for a dead-letter entry.
 * Indicates what type of intervention is needed.
 */
export type DeadLetterNextAction =
	| 'MANUAL_REVIEW'
	| 'RETRY_LATER'
	| 'SKIP'
	| 'FIX_CONTRACT'
	| 'FIX_INFRA'
	| 'REPROCESS';

/** All valid dead-letter next action values for runtime validation. */
export const DEAD_LETTER_NEXT_ACTIONS: readonly DeadLetterNextAction[] = [
	'MANUAL_REVIEW',
	'RETRY_LATER',
	'SKIP',
	'FIX_CONTRACT',
	'FIX_INFRA',
	'REPROCESS',
] as const;

// ─── DeadLetterEntityType ───────────────────────────────────────────────────────
/**
 * Type of entity affected by the dead-letter failure.
 */
export type DeadLetterEntityType =
	| 'DOCUMENT'
	| 'CHUNK'
	| 'JOB'
	| 'SEARCH_QUERY'
	| 'VECTOR_INDEX_ENTRY';

/** All valid dead-letter entity types for runtime validation. */
export const DEAD_LETTER_ENTITY_TYPES: readonly DeadLetterEntityType[] = [
	'DOCUMENT',
	'CHUNK',
	'JOB',
	'SEARCH_QUERY',
	'VECTOR_INDEX_ENTRY',
] as const;

// ─── DeadLetterRecord ───────────────────────────────────────────────────────────
/**
 * Complete record of a failure that requires human or system intervention.
 * Preserves all context needed for diagnosis without storing raw sensitive data.
 */
export interface DeadLetterRecord {
	/** Unique dead-letter record identifier. */
	readonly deadLetterId: string;
	/** Type of entity affected. */
	readonly entityType: DeadLetterEntityType;
	/** Internal entity ID (document, chunk, job, etc.). */
	readonly entityId: string;
	/** Document ID if applicable. */
	readonly documentId?: DocumentId;
	/** Chunk ID if applicable. */
	readonly chunkId?: ChunkId;
	/** Drive file ID if applicable (for source traceability). */
	readonly driveFileId?: string;
	/** Job run that produced this dead-letter. */
	readonly jobRunId: JobRunId;
	/** Correlation ID for end-to-end tracing. */
	readonly correlationId: CorrelationId;
	/** Pipeline stage where the failure occurred. */
	readonly pipelineStage: PipelineJobType;
	/** Integration or component that produced the error. */
	readonly integration: IntegrationSource;
	/** Document/chunk processing status at time of failure. */
	readonly statusAtFailure: DocumentProcessingStatus;
	/** Normalized error code for classification. */
	readonly errorCode: string;
	/** Human-safe error message (no credentials, tokens, or PII). */
	readonly safeErrorMessage: string;
	/** Reference to detailed error log (log entry ID, trace span, etc.). */
	readonly rawErrorRef?: string;
	/** Total retry attempts made before dead-lettering. */
	readonly attemptCount: number;
	/** Last retry decision action before escalation. */
	readonly lastRetryAction: RetryDecisionAction;
	/** When the error was first observed. */
	readonly firstSeenAt: ISODateTime;
	/** When the error was last observed (may differ from first if retried). */
	readonly lastSeenAt: ISODateTime;
	/** Recommended next action. */
	readonly nextAction: DeadLetterNextAction;
	/** Severity for prioritization. */
	readonly severity: DeadLetterSeverity;
	/** Owner area responsible for resolution. */
	readonly ownerArea:
		| 'backend'
		| 'infra'
		| 'ai'
		| 'database'
		| 'security'
		| 'docs';
}

/**
 * Retry policy and decision contracts.
 * Defines how the pipeline handles recoverable errors, backoff strategies,
 * and decisions about whether to retry, skip, or escalate failures.
 */

import type { CorrelationId, JobRunId, DocumentId, ChunkId } from './ids.js';
import type { ISODateTime } from './timestamps.js';
import type { PipelineJobType, IntegrationSource } from './pipeline.js';
import type { DocumentProcessingStatus } from './status.js';

// ─── RetrySchedule ──────────────────────────────────────────────────────────────
/**
 * Backoff strategy for retry timing.
 */
export type RetrySchedule =
	| 'immediate'
	| 'exponential_backoff'
	| 'linear_backoff'
	| 'fixed_delay';

/** All valid retry schedule values for runtime validation. */
export const RETRY_SCHEDULES: readonly RetrySchedule[] = [
	'immediate',
	'exponential_backoff',
	'linear_backoff',
	'fixed_delay',
] as const;

// ─── RetryDecisionAction ────────────────────────────────────────────────────────
/**
 * The action to take after evaluating a failure.
 * Determines whether the system should retry automatically or escalate.
 */
export type RetryDecisionAction =
	| 'retry'
	| 'skip'
	| 'manual_review'
	| 'fix_contract'
	| 'fix_infra'
	| 'reprocess'
	| 'dead_letter';

/** All valid retry decision actions for runtime validation. */
export const RETRY_DECISION_ACTIONS: readonly RetryDecisionAction[] = [
	'retry',
	'skip',
	'manual_review',
	'fix_contract',
	'fix_infra',
	'reprocess',
	'dead_letter',
] as const;

// ─── RetryPolicy ────────────────────────────────────────────────────────────────
/**
 * Policy that governs how retries are executed for a given error type.
 * Applied at job or integration level.
 */
export interface RetryPolicy {
	/** Maximum number of retry attempts before escalation. */
	readonly maxAttempts: number;
	/** Backoff schedule to use between attempts. */
	readonly schedule: RetrySchedule;
	/** Base delay in milliseconds (used as seed for backoff calculation). */
	readonly baseDelayMs: number;
	/** Maximum delay cap in milliseconds. */
	readonly maxDelayMs: number;
	/** Whether to add random jitter to delays. */
	readonly jitter: boolean;
	/** Integration this policy applies to (or null for default). */
	readonly integration?: IntegrationSource;
	/** Pipeline stage this policy applies to (or null for default). */
	readonly stage?: PipelineJobType;
}

// ─── RetryDecision ──────────────────────────────────────────────────────────────
/**
 * The outcome of evaluating a failure against a retry policy.
 * Records what happened, what was decided, and what comes next.
 */
export interface RetryDecision {
	/** Correlation ID for traceability. */
	readonly correlationId: CorrelationId;
	/** Job run where the failure occurred. */
	readonly jobRunId: JobRunId;
	/** Document affected (if applicable). */
	readonly documentId?: DocumentId;
	/** Chunk affected (if applicable). */
	readonly chunkId?: ChunkId;
	/** Pipeline stage where the failure occurred. */
	readonly stage: PipelineJobType;
	/** Integration that produced the error. */
	readonly integration: IntegrationSource;
	/** Document/chunk status at the time of failure. */
	readonly statusAtFailure: DocumentProcessingStatus;
	/** Current attempt number (1-based). */
	readonly attemptNumber: number;
	/** Maximum attempts allowed by the applicable policy. */
	readonly maxAttempts: number;
	/** Whether the error is classified as recoverable. */
	readonly isRecoverable: boolean;
	/** Decision action taken. */
	readonly action: RetryDecisionAction;
	/** When the next retry should be attempted (null if not retrying). */
	readonly nextAttemptAt: ISODateTime | null;
	/** Human-safe error message (no sensitive data). */
	readonly safeErrorMessage: string;
	/** Reference to raw error log. */
	readonly rawErrorRef?: string;
	/** When this decision was made. */
	readonly decidedAt: ISODateTime;
}

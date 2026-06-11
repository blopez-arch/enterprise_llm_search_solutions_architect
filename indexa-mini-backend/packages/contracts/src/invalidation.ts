/**
 * Invalidation event contracts.
 * Defines how the pipeline represents and communicates document/chunk
 * invalidation due to source changes, model updates, or rule modifications.
 */

import type { CorrelationId, DocumentId, ChunkId, JobRunId } from './ids.js';
import type { ISODateTime } from './timestamps.js';

// ─── InvalidationReason ─────────────────────────────────────────────────────────
/**
 * Why a document or chunk was invalidated.
 * Drives the decision of where to re-enter the pipeline.
 */
export type InvalidationReason =
	| 'checksum_changed'
	| 'modified_time_changed'
	| 'deleted_from_source'
	| 'permissions_changed'
	| 'embedding_model_changed'
	| 'chunking_rules_changed'
	| 'manual_invalidation';

/** All valid invalidation reason values for runtime validation. */
export const INVALIDATION_REASONS: readonly InvalidationReason[] = [
	'checksum_changed',
	'modified_time_changed',
	'deleted_from_source',
	'permissions_changed',
	'embedding_model_changed',
	'chunking_rules_changed',
	'manual_invalidation',
] as const;

// ─── InvalidationScope ──────────────────────────────────────────────────────────
/**
 * What entity level the invalidation targets.
 */
export type InvalidationScope = 'document' | 'chunk' | 'embedding' | 'index';

/** All valid invalidation scope values for runtime validation. */
export const INVALIDATION_SCOPES: readonly InvalidationScope[] = [
	'document',
	'chunk',
	'embedding',
	'index',
] as const;

// ─── InvalidationEvent ──────────────────────────────────────────────────────────
/**
 * Represents a detected change that requires reprocessing.
 * The bridge between discovery and controlled re-entry into the pipeline.
 */
export interface InvalidationEvent {
	/** Correlation ID for traceability. */
	readonly correlationId: CorrelationId;
	/** Job run that detected this invalidation (e.g. discovery job). */
	readonly jobRunId?: JobRunId;
	/** Document affected. */
	readonly documentId: DocumentId;
	/** Specific chunks affected (empty if full document invalidation). */
	readonly chunkIds: readonly ChunkId[];
	/** Why the invalidation occurred. */
	readonly reason: InvalidationReason;
	/** What level of the pipeline is impacted. */
	readonly scope: InvalidationScope;
	/** Previous value (e.g. old checksum, old modifiedTime). */
	readonly previousValue?: string;
	/** New value that triggered the invalidation. */
	readonly currentValue?: string;
	/** When the invalidation was detected. */
	readonly detectedAt: ISODateTime;
	/** Technical actor that detected the change. */
	readonly actor: string;
}

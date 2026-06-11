/**
 * Search analytics and user interaction contracts for Indexa Mini.
 *
 * Captures product/operational metrics from search usage:
 * queries, result interactions, and user feedback.
 *
 * Rules:
 * - Never store full query text — use sanitized/hashed representation.
 * - Never store document content or full snippets.
 * - Always include traceability (traceId, correlationId).
 */

import type {
	TraceId,
	CorrelationId,
	TenantId,
	DocumentId,
	ChunkId,
} from './ids.js';
import type { ISODateTime } from './timestamps.js';
import type { SearchMode } from './search.js';
import type { DocumentCategory } from './metadata.js';
import type { AccessRoleTag } from './access.js';

// ─── SearchAnalyticsEvent ──────────────────────────────────────────────────────
/**
 * Aggregated or per-query search analytics event.
 * Used for product metrics, relevance evaluation, and operational monitoring.
 */
export interface SearchAnalyticsEvent {
	/** Event type identifier. */
	readonly eventType:
		| 'search.analytics.query'
		| 'search.analytics.aggregated';
	/** Distributed trace ID (per-query) or batch trace (aggregated). */
	readonly traceId: TraceId;
	/** Correlation ID linking to the original search request. */
	readonly correlationId: CorrelationId;
	/** Tenant scope. */
	readonly tenantId: TenantId;
	/** User identifier (safe, not email). */
	readonly userId?: string;
	/** ISO 8601 timestamp. */
	readonly timestamp: ISODateTime;
	/** Search mode used. */
	readonly searchMode: SearchMode;
	/** Sanitized query (hashed or truncated, never raw sensitive input). */
	readonly querySanitized?: string;
	/** Number of results returned. */
	readonly resultsReturned: number;
	/** Total hits before pagination. */
	readonly totalHits: number;
	/** Total response latency in milliseconds. */
	readonly latencyMs: number;
	/** Whether results came from cache. */
	readonly fromCache: boolean;
	/** Whether reranking was applied. */
	readonly rerankApplied?: boolean;
	/** Zero-result flag for monitoring. */
	readonly zeroResults: boolean;
	/** Document category filter applied (if any). */
	readonly categoryFilter?: DocumentCategory;
	/** Access role used for filtering. */
	readonly accessRole?: AccessRoleTag;
	/** Latency breakdown by stage (optional). */
	readonly latencyBreakdown?: LatencyBreakdown;
}

// ─── LatencyBreakdown ──────────────────────────────────────────────────────────
/**
 * Per-stage latency breakdown for analytics.
 * Lighter than full RuntimeTelemetry — just key stages with durations.
 */
export interface LatencyBreakdown {
	/** Embedding generation time (ms). */
	readonly embeddingMs?: number;
	/** Vector retrieval time (ms). */
	readonly retrievalMs?: number;
	/** Metadata filtering time (ms). */
	readonly filteringMs?: number;
	/** Scoring/reranking time (ms). */
	readonly scoringMs?: number;
	/** Cache lookup time (ms). */
	readonly cacheLookupMs?: number;
	/** Total overhead (response assembly, logging, etc.). */
	readonly overheadMs?: number;
}

// ─── ResultInteractionEvent ────────────────────────────────────────────────────
/**
 * Captures a user interaction with a search result.
 * Used for ranking evaluation and relevance feedback.
 */
export interface ResultInteractionEvent {
	/** Event type identifier. */
	readonly eventType:
		| 'search.result.opened'
		| 'search.result.downloaded'
		| 'search.result.shared';
	/** Distributed trace ID. */
	readonly traceId: TraceId;
	/** Correlation ID linking to the original search. */
	readonly correlationId: CorrelationId;
	/** Tenant scope. */
	readonly tenantId: TenantId;
	/** User who interacted. */
	readonly userId: string;
	/** ISO 8601 timestamp. */
	readonly timestamp: ISODateTime;
	/** Document that was interacted with. */
	readonly documentId: DocumentId;
	/** Chunk that was interacted with (if chunk-level). */
	readonly chunkId?: ChunkId;
	/** Position of the result in the list (0-based). */
	readonly resultPosition: number;
	/** Score that was displayed/used for this result. */
	readonly displayedScore?: number;
	/** Search mode of the original query. */
	readonly searchMode: SearchMode;
	/** Time between search response and interaction (ms). */
	readonly dwellTimeMs?: number;
}

// ─── FeedbackSubmittedEvent ────────────────────────────────────────────────────
/**
 * Captures explicit user feedback on a search result.
 * Used for relevance tuning and quality monitoring.
 */
export interface FeedbackSubmittedEvent {
	/** Event type identifier. */
	readonly eventType: 'search.feedback.submitted';
	/** Distributed trace ID. */
	readonly traceId: TraceId;
	/** Correlation ID linking to the original search. */
	readonly correlationId: CorrelationId;
	/** Tenant scope. */
	readonly tenantId: TenantId;
	/** User who submitted feedback. */
	readonly userId: string;
	/** ISO 8601 timestamp. */
	readonly timestamp: ISODateTime;
	/** Document the feedback is about. */
	readonly documentId: DocumentId;
	/** Chunk the feedback is about (if chunk-level). */
	readonly chunkId?: ChunkId;
	/** Feedback signal: useful, not_useful, or partially_useful. */
	readonly signal: FeedbackSignal;
	/** Optional free-text reason (sanitized, max 500 chars). */
	readonly reason?: string;
	/** Position of the result in the original search. */
	readonly resultPosition: number;
	/** Search mode of the original query. */
	readonly searchMode: SearchMode;
}

// ─── FeedbackSignal ────────────────────────────────────────────────────────────
/** Possible feedback signals a user can submit. */
export type FeedbackSignal = 'useful' | 'not_useful' | 'partially_useful';

/** All valid feedback signals for runtime validation. */
export const FEEDBACK_SIGNALS: readonly FeedbackSignal[] = [
	'useful',
	'not_useful',
	'partially_useful',
] as const;

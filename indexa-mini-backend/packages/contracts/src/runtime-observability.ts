/**
 * Runtime observability contracts for Indexa Mini search pipeline.
 *
 * Captures per-stage latency and runtime telemetry without coupling
 * to a specific tracing/metrics backend (OpenTelemetry, Cloud Trace, etc.).
 */

import type { TraceId, CorrelationId } from './ids.js';
import type { ISODateTime } from './timestamps.js';
import type { SearchMode } from './search.js';

// ─── PipelineStage ─────────────────────────────────────────────────────────────
/** Stages of the runtime search pipeline that emit latency data. */
export type PipelineStageName =
	| 'query_normalization'
	| 'query_rewrite'
	| 'cache_lookup'
	| 'query_embedding'
	| 'lexical_retrieval'
	| 'semantic_retrieval'
	| 'metadata_filtering'
	| 'scoring'
	| 'reranking'
	| 'response_assembly'
	| 'cache_write'
	| 'audit_event';

/** All valid pipeline stage names for runtime validation. */
export const PIPELINE_STAGE_NAMES: readonly PipelineStageName[] = [
	'query_normalization',
	'query_rewrite',
	'cache_lookup',
	'query_embedding',
	'lexical_retrieval',
	'semantic_retrieval',
	'metadata_filtering',
	'scoring',
	'reranking',
	'response_assembly',
	'cache_write',
	'audit_event',
] as const;

// ─── StageLatency ──────────────────────────────────────────────────────────────
/** Latency measurement for a single pipeline stage. */
export interface StageLatency {
	/** Which pipeline stage. */
	readonly stage: PipelineStageName;
	/** Duration in milliseconds. */
	readonly durationMs: number;
	/** Whether this stage was skipped (e.g. cache hit skips embedding). */
	readonly skipped?: boolean;
	/** Whether this stage encountered an error but was non-fatal. */
	readonly hadError?: boolean;
}

// ─── RuntimeTelemetry ──────────────────────────────────────────────────────────
/**
 * Complete telemetry record for a single search request lifecycle.
 * Emitted as a structured log / analytics event after response delivery.
 */
export interface RuntimeTelemetry {
	/** Distributed trace ID. */
	readonly traceId: TraceId;
	/** Correlation ID linking to the original request. */
	readonly correlationId: CorrelationId;
	/** Search mode used. */
	readonly searchMode: SearchMode;
	/** Per-stage latency breakdown. */
	readonly stages: readonly StageLatency[];
	/** Total end-to-end latency in milliseconds. */
	readonly totalLatencyMs: number;
	/** Number of candidate results from retrieval (before filtering/reranking). */
	readonly candidateCount: number;
	/** Number of results returned to the client. */
	readonly returnedCount: number;
	/** Whether the response was served from cache. */
	readonly cacheHit: boolean;
	/** Whether reranking was applied. */
	readonly rerankApplied: boolean;
	/** ISO 8601 timestamp when the request started. */
	readonly requestTimestamp: ISODateTime;
}

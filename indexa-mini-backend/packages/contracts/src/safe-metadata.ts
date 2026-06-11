/**
 * Safe metadata contracts for Indexa Mini audit and analytics.
 *
 * SafeMetadata enforces that audit/analytics payloads never contain
 * sensitive data. This is a structural contract — implementations must
 * sanitize before constructing SafeMetadata objects.
 *
 * PROHIBITED content (must never appear in SafeMetadata):
 * - API keys, tokens, service account keys, refresh tokens
 * - Raw passwords or credential hashes
 * - Full email addresses or phone numbers
 * - Real RFC values with full name correlation
 * - Raw document content or full snippets
 * - Real Google Drive file IDs linked to actual user files
 * - Real vector embeddings
 * - Stack traces with file paths or internal module names
 * - Internal IP addresses or infrastructure hostnames
 */

// ─── SafeMetadata ──────────────────────────────────────────────────────────────
/**
 * Constrained metadata type for audit and analytics events.
 * All values must be sanitized, bounded, and free of sensitive data.
 *
 * Guidelines for producers:
 * - String values: max 200 characters, truncate with "..." if needed.
 * - Numeric values: only counters, scores, durations, or positions.
 * - Boolean values: flags for state (cached, reranked, skipped, etc.).
 * - Never nest deeper than 1 level.
 * - Never include arrays with more than 10 items.
 */
export type SafeMetadata = Record<string, SafeMetadataValue>;

/** Allowed value types within SafeMetadata. */
export type SafeMetadataValue =
	| string
	| number
	| boolean
	| null
	| readonly string[]
	| readonly number[];

// ─── TelemetryMetricName ───────────────────────────────────────────────────────
/**
 * Named metrics that can be reported through telemetry.
 * Used for structured metric emission without free-form strings.
 */
export type TelemetryMetricName =
	| 'search.latency.total_ms'
	| 'search.latency.embedding_ms'
	| 'search.latency.retrieval_ms'
	| 'search.latency.scoring_ms'
	| 'search.results.count'
	| 'search.cache.hit_rate'
	| 'search.zero_result.rate'
	| 'pipeline.job.duration_ms'
	| 'pipeline.job.documents_processed'
	| 'pipeline.job.documents_failed'
	| 'pipeline.dead_letter.count'
	| 'pipeline.retry.count';

/** All valid telemetry metric names for runtime validation. */
export const TELEMETRY_METRIC_NAMES: readonly TelemetryMetricName[] = [
	'search.latency.total_ms',
	'search.latency.embedding_ms',
	'search.latency.retrieval_ms',
	'search.latency.scoring_ms',
	'search.results.count',
	'search.cache.hit_rate',
	'search.zero_result.rate',
	'pipeline.job.duration_ms',
	'pipeline.job.documents_processed',
	'pipeline.job.documents_failed',
	'pipeline.dead_letter.count',
	'pipeline.retry.count',
] as const;

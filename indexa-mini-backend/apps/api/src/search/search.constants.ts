export const SEARCH_DEFAULT_LIMIT = 20;
export const SEARCH_MAX_LIMIT = 100;
export const SEARCH_DEFAULT_OFFSET = 0;
export const SEARCH_MIN_QUERY_LENGTH = 2;
export const SEARCH_ALLOW_ANONYMOUS = (): boolean =>
	process.env.SEARCH_ALLOW_ANONYMOUS === 'true';

/**
 * PVTT-234: New hybrid scoring weights (breaking change from semantic=0.6, lexical=0.35, metadata=0.05)
 * Rationale: Balanced scoring with RRF fusion + recency + enhanced metadata
 */
export const SEARCH_SCORE_WEIGHTS = {
	semantic: 0.4,
	lexical: 0.25,
	metadata: 0.2,
	recency: 0.05,
	rrf: 0.1,
} as const;

/**
 * Recency scoring: exponential decay with half-life of 90 days
 * score = 2^(-daysOld / RECENCY_HALF_LIFE_DAYS)
 */
export const RECENCY_HALF_LIFE_DAYS = 90;

/**
 * RRF (Reciprocal Rank Fusion) parameter k for scoring
 * Higher k = lower fusion sensitivity
 */
export const RRF_K = 60;

/**
 * Metadata match signals to evaluate
 */
export const METADATA_MATCH_SIGNALS = [
	'rfc',
	'client',
	'year',
	'period',
	'documentType',
	'businessDomain',
	'sourcePath',
	'mimeType',
] as const;

/**
 * Reranking feature flag and parameters
 */
export const RERANKING_ENABLED = false; // Feature flag, set to true to enable optional reranking
export const RERANK_TOP_K = 10; // Only rerank top K candidates
export const RERANK_TIMEOUT_MS = 1500; // Timeout for reranking call

/**
 * Reranking score blend: weight of reranker vs baseline
 */
export const RERANK_BLEND_WEIGHTS = {
	reranker: 0.7,
	baseline: 0.3,
} as const;

export const SEARCH_SEMANTIC_TIMEOUT_MS = 15000;

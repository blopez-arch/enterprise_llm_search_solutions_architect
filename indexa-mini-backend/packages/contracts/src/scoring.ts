/**
 * Scoring and reranking contracts for Indexa Mini search pipeline.
 *
 * Designed to support hybrid scoring (semantic + lexical + metadata)
 * without coupling the contract to any specific ranking algorithm.
 */

// ─── ScoreBreakdown ────────────────────────────────────────────────────────────
/**
 * Per-result score decomposition.
 * All sub-scores are optional — the pipeline may not compute all of them.
 * Scores are normalized 0–1 unless otherwise noted.
 */
export interface ScoreBreakdown {
	/** Cosine similarity from vector search (0–1). */
	readonly semanticScore?: number;
	/** BM25 or equivalent lexical relevance (0–1 normalized). */
	readonly lexicalScore?: number;
	/** Boost from metadata match (category, client, period). */
	readonly metadataScore?: number;
	/** Recency boost based on document date. */
	readonly recencyScore?: number;
	/** Access-level weight (full > snippets_only > metadata_only). */
	readonly accessScore?: number;
	/** Score assigned by a reranker model (0–1). */
	readonly rerankScore?: number;
	/** Final blended score after all stages. */
	readonly finalScore: number;
}

// ─── RerankOptions ─────────────────────────────────────────────────────────────
/**
 * Client-provided options to control reranking behavior.
 */
export interface RerankOptions {
	/** Whether to apply reranking (default: true when available). */
	readonly enabled?: boolean;
	/** Maximum candidates to send to the reranker. */
	readonly maxCandidates?: number;
	/** Minimum semantic score threshold before reranking. */
	readonly minScoreThreshold?: number;
}

// ─── QueryRewriteOptions ───────────────────────────────────────────────────────
/**
 * Options for query expansion/rewriting before embedding.
 */
export interface QueryRewriteOptions {
	/** Whether to apply query rewriting (default: false). */
	readonly enabled?: boolean;
	/** Maximum number of expanded queries to generate. */
	readonly maxExpansions?: number;
}

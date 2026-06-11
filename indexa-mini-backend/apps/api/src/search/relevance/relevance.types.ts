/**
 * Relevance scoring and ranking types
 * PVTT-234: Hybrid scoring, RRF fusion, reranking
 */

/**
 * Configurable scoring weights for hybrid formula
 * Must sum to 1.0 (or less if not all components used)
 */
export interface ScoringWeights {
	semantic: number;
	lexical: number;
	metadata: number;
	recency: number;
	rrf: number;
}

/**
 * Score normalization range info
 */
export interface ScoreNormalizationRange {
	min: number;
	max: number;
}

/**
 * Individual score components for a candidate
 */
export interface CandidateScores {
	lexicalScore?: number;
	lexicalScoreNorm?: number;
	semanticScore?: number;
	semanticScoreNorm?: number;
	metadataScore?: number;
	recencyScore?: number;
	rrfScore?: number;
	rerankScore?: number;
	finalScore: number;
}

/**
 * Search filters context for metadata scoring
 */
export interface SearchFilterContext {
	rfc?: string;
	client?: string;
	year?: number;
	period?: string;
	documentType?: string;
	businessDomain?: string;
	sourcePath?: string;
	mimeType?: string;
	[key: string]: any;
}

/**
 * Candidate with enriched metadata for reranking
 */
export interface RerankCandidate {
	id: string;
	title?: string;
	snippet?: string; // Truncated, non-sensitive
	metadata?: Record<string, any>;
	baselineScore: number;
}

/**
 * Result from reranker
 */
export interface RerankResult {
	id: string;
	rerankScore: number;
	rank: number;
	reason?: string;
}

/**
 * Reranker interface for pluggable implementations
 */
export interface Reranker {
	rerank(params: {
		query: string;
		candidates: readonly RerankCandidate[];
		traceId: string;
		timeoutMs: number;
	}): Promise<RerankResult[]>;
}

/**
 * Metadata signal names for scoring
 */
export type MetadataSignal =
	| 'rfc'
	| 'client'
	| 'year'
	| 'period'
	| 'documentType'
	| 'businessDomain'
	| 'sourcePath'
	| 'mimeType';

/**
 * Reranking status in response
 */
export type RerankerStatus =
	| 'NOT_ENABLED'
	| 'SUCCESS'
	| 'FALLBACK'
	| 'TIMEOUT'
	| 'ERROR';

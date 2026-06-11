/**
 * Search request and response contracts for Indexa Mini Search API.
 *
 * Covers the full runtime pipeline from query submission to result delivery:
 * query → normalization → embedding → vector search → filtering → scoring → response.
 */

import type { TraceId, CorrelationId, DocumentId, ChunkId } from './ids.js';
import type { ISODateTime } from './timestamps.js';
import type { DocumentCategory } from './metadata.js';
import type { AccessRoleTag } from './access.js';
import type { SearchFilters } from './filters.js';
import type {
	ScoreBreakdown,
	RerankOptions,
	QueryRewriteOptions,
} from './scoring.js';
import type { PaginationRequest } from './pagination.js';

// ─── SearchMode ────────────────────────────────────────────────────────────────
/** Strategy the Search API uses to retrieve candidates. */
export type SearchMode =
	| 'semantic'
	| 'lexical'
	| 'hybrid'
	| 'hybrid_reranked'
	| 'fallback';

/** All valid search modes for runtime validation. */
export const SEARCH_MODES: readonly SearchMode[] = [
	'semantic',
	'lexical',
	'hybrid',
	'hybrid_reranked',
	'fallback',
] as const;

// ─── SearchRequest ─────────────────────────────────────────────────────────────
/**
 * Payload sent by the frontend (or any consumer) to invoke search.
 * `POST /search`
 */
export interface SearchRequest {
	/** User's natural language query. Min 1 char, max 500 chars. */
	readonly query: string;
	/** Structured filters (fiscal, client, metadata). */
	readonly filters?: SearchFilters;
	/** Maximum results to return (1–100, default 10). */
	readonly topK?: number;
	/** Pagination parameters. */
	readonly pagination?: PaginationRequest;
	/** Retrieval strategy. Default: 'hybrid'. */
	readonly searchMode?: SearchMode;
	/** Effective access role for row-level security enforcement. */
	readonly accessRole?: AccessRoleTag;
	/** Reranking options. */
	readonly rerank?: RerankOptions;
	/** Query rewrite/expansion options. */
	readonly queryRewrite?: QueryRewriteOptions;
	/** Whether to use semantic query cache (default: true). */
	readonly useCache?: boolean;
	/** Client-generated correlation ID for request tracing. */
	readonly correlationId?: CorrelationId;
}

// ─── SearchResultMetadata ──────────────────────────────────────────────────────
/** Metadata attached to each search hit for display and audit. */
export interface SearchResultMetadata {
	/** Document type classification. */
	readonly category: DocumentCategory;
	/** Client RFC if available. */
	readonly rfc?: string;
	/** Client razón social. */
	readonly razonSocial?: string;
	/** Fiscal year. */
	readonly fiscalYear?: number;
	/** Fiscal period label. */
	readonly periodLabel?: string;
	/** Responsible area. */
	readonly areaResponsable?: string;
	/** Source folder/origin. */
	readonly carpeta?: string;
	/** MIME type. */
	readonly mimeType?: string;
	/** File name in source storage. */
	readonly fileName?: string;
	/** Page or section within the document (for chunk-level results). */
	readonly pageOrSection?: string;
}

// ─── SearchHit ─────────────────────────────────────────────────────────────────
/**
 * A single search result bridging Vector Search, PostgreSQL, and the UI.
 */
export interface SearchHit {
	/** Source document identifier. */
	readonly documentId: DocumentId;
	/** Chunk identifier (if result is chunk-level). */
	readonly chunkId?: ChunkId;
	/** Text snippet with the relevant passage (highlighted if possible). */
	readonly snippet: string;
	/** Score decomposition for transparency. */
	readonly score: ScoreBreakdown;
	/** Structured metadata for display and filtering. */
	readonly metadata: SearchResultMetadata;
	/** Original file path in the source Drive structure. */
	readonly sourcePath: string;
	/** Direct link to the original file in Google Drive. */
	readonly driveLink?: string;
	/** Page number or section reference for localization within the document. */
	readonly pageOrSection?: string;
}

// ─── SearchResponse ────────────────────────────────────────────────────────────
/**
 * Full search response returned by `POST /search`.
 * Provides results, pagination, traceability, and timing metadata.
 */
export interface SearchResponse {
	/** Matched results ordered by final score (descending). */
	readonly hits: readonly SearchHit[];
	/** Total number of matching documents (before pagination). */
	readonly totalHits: number;
	/** Current page (1-based). */
	readonly page: number;
	/** Items per page. */
	readonly pageSize: number;
	/** Whether more results are available. */
	readonly hasNextPage: boolean;
	/** The search mode actually used by the pipeline. */
	readonly searchMode: SearchMode;
	/** Whether results were served from semantic cache. */
	readonly fromCache: boolean;
	/** Distributed trace ID for this request. */
	readonly traceId: TraceId;
	/** Correlation ID echoed from request or server-generated. */
	readonly correlationId: CorrelationId;
	/** Total response latency in milliseconds. */
	readonly latencyMs: number;
	/** ISO 8601 timestamp of the response. */
	readonly timestamp: ISODateTime;
}

import type { NumericRestrict, Restrict } from './vector-search-client.js';

export interface SemanticSearchFilters {
	readonly accessRoleTags?: readonly string[];
	readonly documentType?: string;
	readonly year?: number;
	readonly period?: string;
	readonly clientId?: string;
	readonly rfc?: string;
}

export interface SemanticSearchInput {
	readonly query: string;
	readonly filters?: SemanticSearchFilters;
	readonly topK?: number;
	readonly traceId?: string;
	readonly timeoutMs?: number;
}

export interface SemanticSearchMetadata {
	readonly documentId?: string;
	readonly chunkId?: string;
	readonly driveFileId?: string;
	readonly clientId?: string;
	readonly rfc?: string;
	readonly year?: number;
	readonly period?: string;
	readonly documentType?: string;
	readonly sourcePath?: string;
	readonly accessRoleTags?: string[];
	readonly [key: string]: unknown;
}

export interface SemanticSearchCandidate {
	readonly vectorId: string;
	readonly chunkId: string;
	readonly documentId?: string | null;
	readonly driveFileId?: string | null;
	readonly similarityScore: number;
	readonly metadata: SemanticSearchMetadata;
	readonly traceId?: string;
}

export interface SemanticSearchResult {
	readonly candidates: SemanticSearchCandidate[];
	readonly mode: 'semantic';
	readonly traceId?: string;
	readonly embeddingLatencyMs?: number;
	readonly vectorSearchLatencyMs?: number;
	readonly totalLatencyMs?: number;
	readonly fallback?: {
		readonly used: boolean;
		readonly reason?: string;
	};
}

export interface SemanticSearchConfig {
	readonly projectId: string;
	readonly location: string;
	readonly modelId: string;
	readonly embeddingDimension: number;
	readonly indexEndpointId: string;
	readonly indexEndpointResourceName: string;
	readonly deployedIndexId: string;
	readonly topKDefault: number;
	readonly topKMax: number;
	readonly timeoutMs: number;
}

export interface SemanticSearchLogger {
	info?(message: string, meta?: Record<string, unknown>): void;
	warn?(message: string, meta?: Record<string, unknown>): void;
	error?(message: string, meta?: Record<string, unknown>): void;
}

export interface SemanticVectorNeighbor {
	readonly vectorId: string;
	readonly distance?: number;
	readonly similarityScore?: number;
	readonly metadata?: SemanticSearchMetadata;
}

export interface SemanticVectorSearchRequest {
	readonly indexEndpointResourceName: string;
	readonly deployedIndexId: string;
	readonly embedding: readonly number[];
	readonly topK: number;
	readonly restricts?: readonly Restrict[];
	readonly numericRestricts?: readonly NumericRestrict[];
	readonly timeoutMs: number;
	readonly returnFullDatapoint?: boolean;
}

export interface SemanticVectorSearchClient {
	findNeighbors(
		request: SemanticVectorSearchRequest,
	): Promise<SemanticVectorNeighbor[]>;
}

export type SemanticSearchErrorCode =
	| 'SEMANTIC_SEARCH_EMPTY_QUERY'
	| 'SEMANTIC_SEARCH_QUERY_TOO_SHORT'
	| 'SEMANTIC_SEARCH_INVALID_TOP_K'
	| 'SEMANTIC_SEARCH_INVALID_TIMEOUT'
	| 'SEMANTIC_SEARCH_INVALID_YEAR';

export class SemanticSearchInputError extends Error {
	constructor(
		readonly code: SemanticSearchErrorCode,
		message: string,
		readonly traceId?: string,
	) {
		super(message);
		this.name = 'SemanticSearchInputError';
	}
}

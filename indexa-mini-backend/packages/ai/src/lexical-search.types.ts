export interface LexicalSearchFilters {
	readonly clientId?: string;
	readonly rfc?: string;
	readonly year?: number;
	readonly period?: string;
	readonly documentType?: string;
	readonly sourceDriveId?: string;
	readonly folderId?: string;
	readonly sourcePath?: string;
	readonly mimeType?: string;
	readonly dateFrom?: Date | string;
	readonly dateTo?: Date | string;
}

export interface LexicalSearchInput {
	readonly query?: string;
	readonly filters?: LexicalSearchFilters;
	readonly limit?: number;
	readonly offset?: number;
	readonly traceId?: string;
}

export interface LexicalSearchCandidate {
	readonly chunkId: string;
	readonly documentId: string;
	readonly driveFileId: string;
	readonly title: string;
	readonly snippet: string | null;
	readonly lexicalScore: number;
	readonly metadata: unknown | null;
	readonly documentType: string | null;
	readonly clientId: string | null;
	readonly rfc: string | null;
	readonly year: number | null;
	readonly period: string | null;
	readonly sourcePath: string | null;
	readonly mimeType: string | null;
	readonly pageStart: number | null;
	readonly pageEnd: number | null;
	readonly sectionTitle: string | null;
}

export type LexicalSearchErrorCode =
	| 'LEXICAL_SEARCH_EMPTY_INPUT'
	| 'LEXICAL_SEARCH_QUERY_TOO_SHORT'
	| 'LEXICAL_SEARCH_INVALID_LIMIT'
	| 'LEXICAL_SEARCH_INVALID_PERIOD'
	| 'LEXICAL_SEARCH_INVALID_DATE_RANGE';

export class LexicalSearchInputError extends Error {
	constructor(
		readonly code: LexicalSearchErrorCode,
		message: string,
		readonly traceId?: string,
	) {
		super(message);
		this.name = 'LexicalSearchInputError';
	}
}

export interface LexicalSearchPrismaClient {
	$queryRaw<T = unknown>(query: unknown, ...values: unknown[]): Promise<T>;
}

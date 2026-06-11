import {
	join as prismaJoin,
	sqltag as prismaSql,
	type Sql as PrismaSql,
} from '@prisma/client/runtime/client';

import {
	LexicalSearchInputError,
	type LexicalSearchCandidate,
	type LexicalSearchFilters,
	type LexicalSearchInput,
	type LexicalSearchPrismaClient,
} from './lexical-search.types.js';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MIN_QUERY_LENGTH = 2;

export interface NormalizedLexicalSearchFilters {
	readonly clientId?: string;
	readonly rfc?: string;
	readonly year?: number;
	readonly period?: string;
	readonly periodYear?: number;
	readonly periodMonth?: number;
	readonly documentType?: string;
	readonly sourceDriveId?: string;
	readonly folderId?: string;
	readonly sourcePath?: string;
	readonly sourcePathPrefixPattern?: string;
	readonly mimeType?: string;
	readonly dateFrom?: Date;
	readonly dateTo?: Date;
}

export interface NormalizedLexicalSearchInput {
	readonly textQuery?: string;
	readonly filters: NormalizedLexicalSearchFilters;
	readonly hasFilters: boolean;
	readonly limit: number;
	readonly offset: number;
	readonly traceId?: string;
}

interface LexicalSearchRow {
	readonly chunkId: string;
	readonly documentId: string;
	readonly driveFileId: string;
	readonly title: string;
	readonly snippet: string | null;
	readonly lexicalScore: number | string | null;
	readonly metadata: unknown | null;
	readonly documentType: string | null;
	readonly clientId: string | null;
	readonly rfc: string | null;
	readonly year: number | string | null;
	readonly period: string | null;
	readonly sourcePath: string | null;
	readonly mimeType: string | null;
	readonly pageStart: number | string | null;
	readonly pageEnd: number | string | null;
	readonly sectionTitle: string | null;
}

export function normalizeLexicalSearchInput(
	input: LexicalSearchInput,
): NormalizedLexicalSearchInput {
	const limit = input.limit ?? DEFAULT_LIMIT;
	const offset = input.offset ?? 0;

	if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
		throw new LexicalSearchInputError(
			'LEXICAL_SEARCH_INVALID_LIMIT',
			`Lexical search limit must be an integer between 1 and ${MAX_LIMIT}`,
			input.traceId,
		);
	}

	if (!Number.isInteger(offset) || offset < 0) {
		throw new LexicalSearchInputError(
			'LEXICAL_SEARCH_INVALID_LIMIT',
			'Lexical search offset must be a non-negative integer',
			input.traceId,
		);
	}

	const filters = normalizeFilters(input.filters, input.traceId);
	const hasFilters = hasAnyFilter(filters);
	const trimmedQuery = input.query?.trim() ?? '';
	const textQuery =
		trimmedQuery.length >= MIN_QUERY_LENGTH ? trimmedQuery : undefined;

	if (trimmedQuery.length > 0 && !textQuery && !hasFilters) {
		throw new LexicalSearchInputError(
			'LEXICAL_SEARCH_QUERY_TOO_SHORT',
			`Lexical search query must be at least ${MIN_QUERY_LENGTH} characters`,
			input.traceId,
		);
	}

	if (!textQuery && !hasFilters) {
		throw new LexicalSearchInputError(
			'LEXICAL_SEARCH_EMPTY_INPUT',
			'Lexical search requires a query or at least one metadata filter',
			input.traceId,
		);
	}

	return {
		textQuery,
		filters,
		hasFilters,
		limit,
		offset,
		traceId: input.traceId,
	};
}

export function buildLexicalSearchQuery(
	input: NormalizedLexicalSearchInput,
): PrismaSql {
	const conditions = buildWhereConditions(input);
	const whereClause = prismaJoin(conditions, ' AND ');

	if (input.textQuery) {
		return prismaSql`
			WITH q AS (
				SELECT websearch_to_tsquery('spanish', ${input.textQuery}) AS tsq
			)
			SELECT
				c.chunk_id AS "chunkId",
				c.document_id AS "documentId",
				sf.drive_file_id AS "driveFileId",
				d.title AS "title",
				ts_headline(
					'spanish',
					c.text,
					q.tsq,
					'MaxFragments=2, MinWords=8, MaxWords=24'
				) AS "snippet",
				ts_rank_cd(
					to_tsvector('spanish', coalesce(c.text, '')),
					q.tsq
				)::double precision AS "lexicalScore",
				c.metadata AS "metadata",
				dc.code AS "documentType",
				d.client_id AS "clientId",
				cl.rfc AS "rfc",
				fp.fiscal_year AS "year",
				CASE
					WHEN fp.fiscal_year IS NULL OR fp.fiscal_month IS NULL THEN NULL
					ELSE concat(fp.fiscal_year, '-', lpad(fp.fiscal_month::text, 2, '0'))
				END AS "period",
				sf.path AS "sourcePath",
				sf.mime_type AS "mimeType",
				c.page_start AS "pageStart",
				c.page_end AS "pageEnd",
				c.heading AS "sectionTitle"
			FROM semantic_chunks c
			JOIN documents d ON d.document_id = c.document_id
			JOIN source_files sf ON sf.source_file_id = d.source_file_id
			LEFT JOIN clients cl ON cl.client_id = d.client_id
			LEFT JOIN fiscal_periods fp ON fp.fiscal_period_id = d.fiscal_period_id
			LEFT JOIN document_categories dc ON dc.document_category_id = d.document_category_id
			CROSS JOIN q
			WHERE ${whereClause}
			ORDER BY "lexicalScore" DESC, c.created_at DESC, c.chunk_id ASC
			LIMIT ${input.limit}
			OFFSET ${input.offset}
		`;
	}

	return prismaSql`
		SELECT
			c.chunk_id AS "chunkId",
			c.document_id AS "documentId",
			sf.drive_file_id AS "driveFileId",
			d.title AS "title",
			left(c.text, 280) AS "snippet",
			0::double precision AS "lexicalScore",
			c.metadata AS "metadata",
			dc.code AS "documentType",
			d.client_id AS "clientId",
			cl.rfc AS "rfc",
			fp.fiscal_year AS "year",
			CASE
				WHEN fp.fiscal_year IS NULL OR fp.fiscal_month IS NULL THEN NULL
				ELSE concat(fp.fiscal_year, '-', lpad(fp.fiscal_month::text, 2, '0'))
			END AS "period",
			sf.path AS "sourcePath",
			sf.mime_type AS "mimeType",
			c.page_start AS "pageStart",
			c.page_end AS "pageEnd",
			c.heading AS "sectionTitle"
		FROM semantic_chunks c
		JOIN documents d ON d.document_id = c.document_id
		JOIN source_files sf ON sf.source_file_id = d.source_file_id
		LEFT JOIN clients cl ON cl.client_id = d.client_id
		LEFT JOIN fiscal_periods fp ON fp.fiscal_period_id = d.fiscal_period_id
		LEFT JOIN document_categories dc ON dc.document_category_id = d.document_category_id
		WHERE ${whereClause}
		ORDER BY c.created_at DESC, c.chunk_id ASC
		LIMIT ${input.limit}
		OFFSET ${input.offset}
	`;
}

export async function executeLexicalSearch(
	prisma: LexicalSearchPrismaClient,
	input: LexicalSearchInput,
): Promise<LexicalSearchCandidate[]> {
	const normalized = normalizeLexicalSearchInput(input);
	const query = buildLexicalSearchQuery(normalized);
	const rows = await prisma.$queryRaw<LexicalSearchRow[]>(query);

	return rows.map(mapRowToCandidate);
}

function normalizeFilters(
	filters: LexicalSearchFilters | undefined,
	traceId: string | undefined,
): NormalizedLexicalSearchFilters {
	const period = normalizeOptionalString(filters?.period);
	const parsedPeriod = period ? parsePeriod(period, traceId) : undefined;
	const year = normalizeYear(filters?.year, traceId);

	if (
		year !== undefined &&
		parsedPeriod !== undefined &&
		year !== parsedPeriod.year
	) {
		throw new LexicalSearchInputError(
			'LEXICAL_SEARCH_INVALID_PERIOD',
			'Lexical search year filter must match the period year',
			traceId,
		);
	}

	const sourcePath = normalizeSourcePath(filters?.sourcePath);
	const dateFrom = normalizeDate(filters?.dateFrom, traceId);
	const dateTo = normalizeDate(filters?.dateTo, traceId);

	if (dateFrom && dateTo && dateFrom.getTime() > dateTo.getTime()) {
		throw new LexicalSearchInputError(
			'LEXICAL_SEARCH_INVALID_DATE_RANGE',
			'Lexical search dateFrom must be before or equal to dateTo',
			traceId,
		);
	}

	return {
		clientId: normalizeOptionalString(filters?.clientId),
		rfc: normalizeOptionalString(filters?.rfc),
		year,
		period,
		periodYear: parsedPeriod?.year,
		periodMonth: parsedPeriod?.month,
		documentType: normalizeOptionalString(filters?.documentType),
		sourceDriveId: normalizeOptionalString(filters?.sourceDriveId),
		folderId: normalizeOptionalString(filters?.folderId),
		sourcePath,
		sourcePathPrefixPattern: sourcePath
			? `${escapeLikePattern(sourcePath)}/%`
			: undefined,
		mimeType: normalizeOptionalString(filters?.mimeType),
		dateFrom,
		dateTo,
	};
}

function buildWhereConditions(
	input: NormalizedLexicalSearchInput,
): PrismaSql[] {
	const filters = input.filters;
	const conditions: PrismaSql[] = [
		prismaSql`c.status = 'active'`,
		prismaSql`d.current_status = 'ready'`,
		prismaSql`d.is_searchable = true`,
	];

	if (input.textQuery) {
		conditions.push(
			prismaSql`to_tsvector('spanish', coalesce(c.text, '')) @@ q.tsq`,
		);
	}

	if (filters.clientId) {
		conditions.push(prismaSql`d.client_id = ${filters.clientId}`);
	}

	if (filters.rfc) {
		conditions.push(prismaSql`cl.rfc = ${filters.rfc}`);
	}

	if (filters.year !== undefined) {
		conditions.push(prismaSql`fp.fiscal_year = ${filters.year}`);
	}

	if (filters.periodYear !== undefined && filters.periodMonth !== undefined) {
		conditions.push(prismaSql`fp.fiscal_year = ${filters.periodYear}`);
		conditions.push(prismaSql`fp.fiscal_month = ${filters.periodMonth}`);
	}

	if (filters.documentType) {
		conditions.push(prismaSql`dc.code = ${filters.documentType}`);
	}

	if (filters.sourceDriveId) {
		conditions.push(
			prismaSql`sf.shared_drive_id = ${filters.sourceDriveId}`,
		);
	}

	if (filters.folderId) {
		conditions.push(prismaSql`sf.folder_id = ${filters.folderId}`);
	}

	if (filters.sourcePath && filters.sourcePathPrefixPattern) {
		conditions.push(
			prismaSql`(sf.path = ${filters.sourcePath} OR sf.path LIKE ${filters.sourcePathPrefixPattern} ESCAPE '!')`,
		);
	}

	if (filters.mimeType) {
		conditions.push(prismaSql`sf.mime_type = ${filters.mimeType}`);
	}

	if (filters.dateFrom) {
		conditions.push(prismaSql`sf.modified_time >= ${filters.dateFrom}`);
	}

	if (filters.dateTo) {
		conditions.push(prismaSql`sf.modified_time <= ${filters.dateTo}`);
	}

	return conditions;
}

function hasAnyFilter(filters: NormalizedLexicalSearchFilters): boolean {
	return Object.values(filters).some((value) => value !== undefined);
}

function normalizeOptionalString(
	value: string | undefined,
): string | undefined {
	const trimmed = value?.trim();
	return trimmed ? trimmed : undefined;
}

function normalizeSourcePath(value: string | undefined): string | undefined {
	const trimmed = normalizeOptionalString(value);
	if (!trimmed || trimmed === '/') {
		return trimmed;
	}

	return trimmed.replace(/\/+$/u, '');
}

function normalizeYear(
	value: number | undefined,
	traceId: string | undefined,
): number | undefined {
	if (value === undefined) {
		return undefined;
	}

	if (!Number.isInteger(value)) {
		throw new LexicalSearchInputError(
			'LEXICAL_SEARCH_INVALID_PERIOD',
			'Lexical search year filter must be an integer',
			traceId,
		);
	}

	return value;
}

function normalizeDate(
	value: Date | string | undefined,
	traceId: string | undefined,
): Date | undefined {
	if (value === undefined) {
		return undefined;
	}

	const normalized =
		value instanceof Date
			? new Date(value.getTime())
			: new Date(value.trim());

	if (Number.isNaN(normalized.getTime())) {
		throw new LexicalSearchInputError(
			'LEXICAL_SEARCH_INVALID_DATE_RANGE',
			'Lexical search date filters must be valid dates',
			traceId,
		);
	}

	return normalized;
}

function parsePeriod(
	period: string,
	traceId: string | undefined,
): { year: number; month: number } {
	const match = /^(\d{4})-(0[1-9]|1[0-2])$/u.exec(period);

	if (!match) {
		throw new LexicalSearchInputError(
			'LEXICAL_SEARCH_INVALID_PERIOD',
			'Lexical search period must use YYYY-MM format',
			traceId,
		);
	}

	return {
		year: Number(match[1]),
		month: Number(match[2]),
	};
}

function escapeLikePattern(value: string): string {
	return value.replace(/[!%_]/gu, (match) => `!${match}`);
}

function mapRowToCandidate(row: LexicalSearchRow): LexicalSearchCandidate {
	return {
		chunkId: row.chunkId,
		documentId: row.documentId,
		driveFileId: row.driveFileId,
		title: row.title,
		snippet: row.snippet,
		lexicalScore: Number(row.lexicalScore ?? 0),
		metadata: row.metadata,
		documentType: row.documentType,
		clientId: row.clientId,
		rfc: row.rfc,
		year: row.year === null ? null : Number(row.year),
		period: row.period,
		sourcePath: row.sourcePath,
		mimeType: row.mimeType,
		pageStart: row.pageStart === null ? null : Number(row.pageStart),
		pageEnd: row.pageEnd === null ? null : Number(row.pageEnd),
		sectionTitle: row.sectionTitle,
	};
}

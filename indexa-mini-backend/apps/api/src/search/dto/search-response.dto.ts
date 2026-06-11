import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type SearchResponseMode =
	| 'hybrid'
	| 'lexical'
	| 'semantic'
	| 'lexical_fallback';

export type SearchResultSource = 'lexical' | 'semantic';

export class SearchScoreBreakdownDto {
	@ApiPropertyOptional({
		description: 'Lexical score component (raw BM25).',
		example: 0.72,
	})
	readonly lexicalScore?: number;

	@ApiPropertyOptional({
		description: 'Lexical score normalized to [0, 1].',
		example: 0.72,
	})
	readonly lexicalScoreNorm?: number;

	@ApiPropertyOptional({
		description: 'Semantic score component (raw cosine similarity).',
		example: 0.84,
	})
	readonly semanticScore?: number;

	@ApiPropertyOptional({
		description: 'Semantic score normalized to [0, 1].',
		example: 0.84,
	})
	readonly semanticScoreNorm?: number;

	@ApiPropertyOptional({
		description: 'Metadata score component (filter matching).',
		example: 0.5,
	})
	readonly metadataScore?: number;

	@ApiPropertyOptional({
		description: 'Recency score component (exponential decay).',
		example: 0.95,
	})
	readonly recencyScore?: number;

	@ApiPropertyOptional({
		description: 'RRF (Reciprocal Rank Fusion) score component.',
		example: 0.8,
	})
	readonly rrfScore?: number;

	@ApiPropertyOptional({
		description:
			'Reranker score component (if reranking enabled and applied).',
		example: 0.85,
	})
	readonly rerankScore?: number;

	@ApiPropertyOptional({
		description: 'Final combined score (hybrid blend).',
		example: 0.8,
	})
	readonly finalScore?: number;

	@ApiProperty({
		description: 'Search sources that contributed to the result.',
		enum: ['lexical', 'semantic'],
		isArray: true,
		example: ['lexical', 'semantic'],
	})
	readonly sources!: readonly SearchResultSource[];
}

export class SearchResultMetadataDto {
	@ApiPropertyOptional({
		description: 'Document type code.',
		example: 'invoice',
	})
	readonly documentType?: string | null;

	@ApiPropertyOptional({
		description: 'Business domain.',
		example: 'finance',
	})
	readonly businessDomain?: string | null;

	@ApiPropertyOptional({
		description: 'Sensitivity classification.',
		example: 'internal',
	})
	readonly sensitivityClassification?: string | null;

	@ApiPropertyOptional({
		description: 'Classification alias from source metadata.',
		example: 'internal',
	})
	readonly classification?: string | null;

	@ApiPropertyOptional({
		description: 'Sensitivity level alias from source metadata.',
		example: 'internal',
	})
	readonly sensitivityLevel?: string | null;

	@ApiPropertyOptional({
		description: 'Sensitivity alias from source metadata.',
		example: 'internal',
	})
	readonly sensitivity?: string | null;

	@ApiPropertyOptional({
		description: 'Access role tags associated with the result metadata.',
		isArray: true,
		type: String,
		example: ['operacion'],
	})
	readonly accessRoleTags?: readonly string[] | null;

	@ApiPropertyOptional({
		description: 'Access policy version.',
		example: 'v1',
	})
	readonly accessPolicyVersion?: string | null;

	@ApiPropertyOptional({
		description: 'Matching chunk identifier from semantic metadata.',
		example: 'chunk_123',
	})
	readonly chunkId?: string | null;

	@ApiPropertyOptional({
		description: 'Matching document identifier from semantic metadata.',
		example: 'doc_123',
	})
	readonly documentId?: string | null;

	@ApiPropertyOptional({
		description: 'Google Drive file identifier from semantic metadata.',
		example: '1AbCdEfGhIjKlMnOp',
	})
	readonly driveFileId?: string | null;

	@ApiPropertyOptional({
		description: 'Vector identifier from semantic metadata.',
		example: 'vector_123',
	})
	readonly vectorId?: string | null;

	@ApiPropertyOptional({
		description: 'Search sources associated with the metadata.',
		enum: ['lexical', 'semantic'],
		isArray: true,
		example: ['semantic'],
	})
	readonly sources?: readonly SearchResultSource[] | null;

	@ApiPropertyOptional({
		description: 'Client identifier.',
		example: 'client_123',
	})
	readonly clientId?: string | null;

	@ApiPropertyOptional({
		description: 'Client name.',
		example: 'Acme SA de CV',
	})
	readonly clientName?: string | null;

	@ApiPropertyOptional({
		description: 'Client RFC.',
		example: 'ACM010101ABC',
	})
	readonly rfc?: string | null;

	@ApiPropertyOptional({ description: 'Fiscal year.', example: 2026 })
	readonly year?: number | null;

	@ApiPropertyOptional({ description: 'Fiscal period.', example: '2026-01' })
	readonly period?: string | null;

	@ApiPropertyOptional({
		description: 'Google Drive shared drive identifier.',
		example: '0AExampleDriveId',
	})
	readonly sourceDriveId?: string | null;

	@ApiPropertyOptional({
		description: 'Google Drive folder identifier.',
		example: '1AbCdEfGhIjKlMnOp',
	})
	readonly folderId?: string | null;

	@ApiPropertyOptional({
		description: 'Source path.',
		example: '/clients/acme/invoices/january.pdf',
	})
	readonly sourcePath?: string | null;

	@ApiPropertyOptional({
		description: 'Source file MIME type.',
		example: 'application/pdf',
	})
	readonly mimeType?: string | null;

	@ApiPropertyOptional({
		description: 'Starting page number for the matching chunk.',
		example: 1,
	})
	readonly pageStart?: number | null;

	@ApiPropertyOptional({
		description: 'Ending page number for the matching chunk.',
		example: 2,
	})
	readonly pageEnd?: number | null;

	@ApiPropertyOptional({
		description: 'Section title for the matching chunk.',
		example: 'January invoices',
	})
	readonly sectionTitle?: string | null;
}

export class SearchResultDto {
	@ApiPropertyOptional({
		description: 'Chunk identifier.',
		example: 'chunk_123',
	})
	readonly chunkId?: string;

	@ApiPropertyOptional({
		description: 'Document identifier.',
		example: 'doc_123',
	})
	readonly documentId?: string;

	@ApiPropertyOptional({
		description: 'Google Drive file identifier.',
		example: '1AbCdEfGhIjKlMnOp',
	})
	readonly driveFileId?: string;

	@ApiProperty({
		description: 'Result title.',
		example: 'January invoice summary.pdf',
	})
	readonly title!: string;

	@ApiPropertyOptional({
		description: 'Text snippet for the result.',
		example: 'Factura emitida en enero para Acme...',
		nullable: true,
	})
	readonly snippet?: string | null;

	@ApiProperty({ description: 'Combined result score.', example: 0.91 })
	readonly score!: number;

	@ApiPropertyOptional({
		description: 'Optional score breakdown.',
		type: SearchScoreBreakdownDto,
	})
	readonly scoreBreakdown?: SearchScoreBreakdownDto;

	@ApiProperty({
		description: 'Result metadata.',
		type: SearchResultMetadataDto,
	})
	readonly metadata!: Partial<SearchResultMetadataDto>;

	@ApiPropertyOptional({
		description: 'Google Drive web view URL.',
		example: 'https://drive.google.com/file/d/example/view',
		nullable: true,
	})
	readonly driveUrl?: string | null;

	@ApiProperty({
		description: 'Trace identifier for the search operation.',
		example: 'trace_01HX...',
	})
	readonly traceId!: string;
}

export class SearchPaginationResponseDto {
	@ApiProperty({ description: 'Requested limit.', example: 10 })
	readonly limit!: number;

	@ApiProperty({ description: 'Requested offset.', example: 0 })
	readonly offset!: number;

	@ApiProperty({ description: 'Number of results returned.', example: 10 })
	readonly returned!: number;

	@ApiProperty({
		description: 'Whether more results are available.',
		example: false,
	})
	readonly hasMore!: boolean;
}

export class SearchTimingsDto {
	@ApiProperty({
		description: 'Request validation latency in milliseconds.',
		example: 1,
	})
	readonly requestValidationLatencyMs!: number;

	@ApiPropertyOptional({
		description: 'Lexical search latency in milliseconds.',
		example: 12,
	})
	readonly lexicalLatencyMs?: number;

	@ApiPropertyOptional({
		description: 'Semantic search latency in milliseconds.',
		example: 25,
	})
	readonly semanticLatencyMs?: number;

	@ApiPropertyOptional({
		description: 'Result merge latency in milliseconds.',
		example: 3,
	})
	readonly mergeLatencyMs?: number;

	@ApiPropertyOptional({
		description: 'Authorization latency in milliseconds.',
		example: 4,
	})
	readonly authorizationLatencyMs?: number;

	@ApiPropertyOptional({
		description: 'Audit latency in milliseconds.',
		example: 2,
	})
	readonly auditLatencyMs?: number;

	@ApiPropertyOptional({
		description: 'Reranking latency in milliseconds (if applied).',
		example: 150,
	})
	readonly rerankingLatencyMs?: number;

	@ApiProperty({
		description: 'Total search latency in milliseconds.',
		example: 44,
	})
	readonly totalLatencyMs!: number;
}

export class SearchFallbackDto {
	@ApiProperty({
		description: 'Whether fallback behavior was used.',
		example: false,
	})
	readonly used!: boolean;

	@ApiPropertyOptional({
		description: 'Fallback reason.',
		example: 'semantic_unavailable',
	})
	readonly reason?: string;

	@ApiPropertyOptional({
		description: 'Reranker status (if reranking was attempted).',
		enum: ['NOT_ENABLED', 'SUCCESS', 'FALLBACK', 'TIMEOUT', 'ERROR'],
		example: 'SUCCESS',
	})
	readonly rerankerStatus?: string;
}

export class SearchResponseDto {
	@ApiProperty({
		description: 'Trace identifier for the search operation.',
		example: 'trace_01HX...',
	})
	readonly traceId!: string;

	@ApiPropertyOptional({
		description: 'Query used for the search.',
		example: 'facturas de enero para Acme',
	})
	readonly query?: string;

	@ApiProperty({
		description: 'Search mode used to produce the response.',
		enum: ['hybrid', 'lexical', 'semantic', 'lexical_fallback'],
		example: 'hybrid',
	})
	readonly mode!: SearchResponseMode;

	@ApiProperty({
		description: 'Search results.',
		type: SearchResultDto,
		isArray: true,
	})
	readonly results!: readonly SearchResultDto[];

	@ApiProperty({
		description: 'Pagination details.',
		type: SearchPaginationResponseDto,
	})
	readonly pagination!: SearchPaginationResponseDto;

	@ApiProperty({
		description: 'Search timing details.',
		type: SearchTimingsDto,
	})
	readonly timings!: SearchTimingsDto;

	@ApiPropertyOptional({
		description: 'Fallback details when fallback behavior was used.',
		type: SearchFallbackDto,
	})
	readonly fallback?: SearchFallbackDto;
}

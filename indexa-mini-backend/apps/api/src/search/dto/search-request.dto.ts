import { ApiPropertyOptional } from '@nestjs/swagger';

export type SearchMode = 'hybrid' | 'lexical' | 'semantic';

export class SearchFiltersDto {
	@ApiPropertyOptional({
		description: 'Client identifier.',
		example: 'client_123',
	})
	readonly clientId?: string;

	@ApiPropertyOptional({
		description: 'Client name.',
		example: 'Acme SA de CV',
	})
	readonly client?: string;

	@ApiPropertyOptional({
		description: 'Client RFC.',
		example: 'ACM010101ABC',
	})
	readonly rfc?: string;

	@ApiPropertyOptional({ description: 'Fiscal year.', example: 2026 })
	readonly year?: number;

	@ApiPropertyOptional({ description: 'Fiscal period.', example: '2026-01' })
	readonly period?: string;

	@ApiPropertyOptional({
		description: 'Document type code.',
		example: 'invoice',
	})
	readonly documentType?: string;

	@ApiPropertyOptional({
		description: 'Google Drive shared drive identifier.',
		example: '0AExampleDriveId',
	})
	readonly sourceDriveId?: string;

	@ApiPropertyOptional({
		description: 'Google Drive folder identifier.',
		example: '1AbCdEfGhIjKlMnOp',
	})
	readonly folderId?: string;

	@ApiPropertyOptional({
		description: 'Source path prefix.',
		example: '/clients/acme/invoices',
	})
	readonly sourcePath?: string;

	@ApiPropertyOptional({
		description: 'Source file MIME type.',
		example: 'application/pdf',
	})
	readonly mimeType?: string;

	@ApiPropertyOptional({
		description: 'Inclusive start date filter in ISO 8601 format.',
		example: '2026-01-01',
	})
	readonly dateFrom?: string;

	@ApiPropertyOptional({
		description: 'Inclusive end date filter in ISO 8601 format.',
		example: '2026-12-31',
	})
	readonly dateTo?: string;
}

export class SearchPaginationDto {
	@ApiPropertyOptional({
		description: 'Maximum number of results to return.',
		example: 10,
		minimum: 1,
	})
	readonly limit?: number;

	@ApiPropertyOptional({
		description: 'Number of results to skip.',
		example: 0,
		minimum: 0,
	})
	readonly offset?: number;
}

export class SearchOptionsDto {
	@ApiPropertyOptional({
		description: 'Search execution mode.',
		enum: ['hybrid', 'lexical', 'semantic'],
		example: 'hybrid',
	})
	readonly mode?: SearchMode;

	@ApiPropertyOptional({
		description: 'Include per-result score breakdown details.',
		example: false,
	})
	readonly includeScoreBreakdown?: boolean;
}

export class SearchRequestDto {
	@ApiPropertyOptional({
		description: 'Free-text query to search for.',
		example: 'facturas de enero para Acme',
	})
	readonly query?: string;

	@ApiPropertyOptional({
		description: 'Structured filters applied to the search.',
		type: SearchFiltersDto,
	})
	readonly filters?: SearchFiltersDto;

	@ApiPropertyOptional({
		description: 'Pagination controls.',
		type: SearchPaginationDto,
	})
	readonly pagination?: SearchPaginationDto;

	@ApiPropertyOptional({
		description: 'Search execution options.',
		type: SearchOptionsDto,
	})
	readonly options?: SearchOptionsDto;
}

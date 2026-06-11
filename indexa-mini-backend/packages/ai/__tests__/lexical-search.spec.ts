import { describe, expect, it, vi } from 'vitest';

import {
	buildLexicalSearchQuery,
	executeLexicalSearch,
	normalizeLexicalSearchInput,
} from '../src/lexical-search.repository.js';
import { lexicalSearch } from '../src/lexical-search.service.js';
import { LexicalSearchInputError } from '../src/lexical-search.types.js';

function inspectSql(statement: unknown): { sql: string; values: unknown[] } {
	const candidate = statement as {
		readonly sql?: string;
		readonly text?: string;
		readonly values?: unknown[];
	};

	return {
		sql: candidate.sql ?? candidate.text ?? String(statement),
		values: candidate.values ?? [],
	};
}

describe('normalizeLexicalSearchInput', () => {
	it('trims query, applies defaults, and parses fiscal period filters', () => {
		const normalized = normalizeLexicalSearchInput({
			query: '  IVA acreditable  ',
			filters: {
				period: '2024-03',
				sourcePath: '/Clientes/ACME/Fiscal///',
			},
		});

		expect(normalized.textQuery).toBe('IVA acreditable');
		expect(normalized.limit).toBe(20);
		expect(normalized.offset).toBe(0);
		expect(normalized.filters.periodYear).toBe(2024);
		expect(normalized.filters.periodMonth).toBe(3);
		expect(normalized.filters.sourcePath).toBe('/Clientes/ACME/Fiscal');
	});

	it('allows filters-only searches and ignores a too-short query when filters exist', () => {
		const normalized = normalizeLexicalSearchInput({
			query: 'i',
			filters: { clientId: '59712f82-1a96-4a07-98b4-966f4f58963d' },
		});

		expect(normalized.textQuery).toBeUndefined();
		expect(normalized.hasFilters).toBe(true);
	});

	it('escapes sourcePath LIKE metacharacters for prefix matching', () => {
		const normalized = normalizeLexicalSearchInput({
			filters: { sourcePath: '/Clientes/100%_SAT' },
		});

		expect(normalized.filters.sourcePathPrefixPattern).toBe(
			'/Clientes/100!%!_SAT/%',
		);
	});

	it('rejects empty input and invalid controls', () => {
		expect(() => normalizeLexicalSearchInput({ query: ' ' })).toThrow(
			LexicalSearchInputError,
		);
		expect(() => normalizeLexicalSearchInput({ query: 'i' })).toThrow(
			/at least 2 characters/u,
		);
		expect(() =>
			normalizeLexicalSearchInput({ query: 'iva', limit: 101 }),
		).toThrow(/limit/u);
		expect(() =>
			normalizeLexicalSearchInput({
				filters: { period: '2024-13' },
			}),
		).toThrow(/YYYY-MM/u);
		expect(() =>
			normalizeLexicalSearchInput({
				filters: { dateFrom: '2024-04-01', dateTo: '2024-03-01' },
			}),
		).toThrow(/dateFrom/u);
	});
});

describe('buildLexicalSearchQuery', () => {
	it('builds full-text search SQL with parameterized user input and combined filters', () => {
		const maliciousQuery = "IVA'); DROP TABLE semantic_chunks; --";
		const statement = buildLexicalSearchQuery(
			normalizeLexicalSearchInput({
				query: maliciousQuery,
				filters: {
					clientId: '59712f82-1a96-4a07-98b4-966f4f58963d',
					rfc: 'AAA010101AAA',
					year: 2024,
					period: '2024-03',
					documentType: 'tax_return',
					sourceDriveId: '0e712cad-9032-4758-a591-4e5edc5fcd82',
					folderId: '3585534c-d2d3-48fe-82c2-a838e4407542',
					sourcePath: '/Clientes/ACME/Fiscal',
					mimeType: 'application/pdf',
					dateFrom: '2024-03-01T00:00:00.000Z',
					dateTo: '2024-03-31T23:59:59.000Z',
				},
			}),
		);

		const { sql, values } = inspectSql(statement);

		expect(sql).toContain('websearch_to_tsquery');
		expect(sql).toContain('to_tsvector');
		expect(sql).toContain('d.client_id');
		expect(sql).toContain('cl.rfc');
		expect(sql).toContain('fp.fiscal_year');
		expect(sql).toContain('dc.code');
		expect(sql).toContain('sf.shared_drive_id');
		expect(sql).toContain('sf.folder_id');
		expect(sql).toContain('sf.path');
		expect(sql).toContain('sf.mime_type');
		expect(sql).not.toContain('DROP TABLE');
		expect(values).toContain(maliciousQuery);
	});

	it('builds filters-only exact match SQL with zero lexical score', () => {
		const statement = buildLexicalSearchQuery(
			normalizeLexicalSearchInput({
				filters: {
					clientId: '59712f82-1a96-4a07-98b4-966f4f58963d',
				},
			}),
		);

		const { sql } = inspectSql(statement);

		expect(sql).not.toContain('websearch_to_tsquery');
		expect(sql).toContain('0::double precision AS "lexicalScore"');
		expect(sql).toContain('d.client_id');
	});
});

describe('lexicalSearch', () => {
	it('executes the generated query and maps normalized candidates', async () => {
		const prisma = {
			$queryRaw: vi.fn().mockResolvedValue([
				{
					chunkId: 'chunk-1',
					documentId: 'doc-1',
					driveFileId: 'drive-file-1',
					title: 'Declaracion IVA',
					snippet: 'IVA acreditable',
					lexicalScore: '0.42',
					metadata: { source: 'fixture' },
					documentType: 'tax_return',
					clientId: 'client-1',
					rfc: 'AAA010101AAA',
					year: '2024',
					period: '2024-03',
					sourcePath: '/Clientes/ACME/Fiscal',
					mimeType: 'application/pdf',
					pageStart: '1',
					pageEnd: '2',
					sectionTitle: 'IVA',
				},
			]),
		};

		const results = await lexicalSearch(prisma, {
			query: 'IVA acreditable',
		});

		expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
		expect(results).toEqual([
			{
				chunkId: 'chunk-1',
				documentId: 'doc-1',
				driveFileId: 'drive-file-1',
				title: 'Declaracion IVA',
				snippet: 'IVA acreditable',
				lexicalScore: 0.42,
				metadata: { source: 'fixture' },
				documentType: 'tax_return',
				clientId: 'client-1',
				rfc: 'AAA010101AAA',
				year: 2024,
				period: '2024-03',
				sourcePath: '/Clientes/ACME/Fiscal',
				mimeType: 'application/pdf',
				pageStart: 1,
				pageEnd: 2,
				sectionTitle: 'IVA',
			},
		]);
	});

	it('does not hit the database for invalid input', async () => {
		const prisma = {
			$queryRaw: vi.fn(),
		};

		await expect(
			executeLexicalSearch(prisma, { query: '' }),
		).rejects.toThrow(LexicalSearchInputError);
		expect(prisma.$queryRaw).not.toHaveBeenCalled();
	});
});

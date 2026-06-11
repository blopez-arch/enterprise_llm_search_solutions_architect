import { describe, it, expect } from 'vitest';
import { parseLocally, canParseLocally } from '../src/local-parsers.js';

describe('parseLocally', () => {
	describe('text formats', () => {
		it('parses plain text', async () => {
			const content = Buffer.from('Hello, world!');
			const result = await parseLocally(
				content,
				'text/plain',
				'hello.txt',
			);
			expect(result).not.toBeNull();
			expect(result!.text).toBe('Hello, world!');
			expect(result!.warnings).toHaveLength(0);
		});

		it('parses markdown', async () => {
			const content = Buffer.from('# Title\n\nParagraph');
			const result = await parseLocally(
				content,
				'text/markdown',
				'doc.md',
			);
			expect(result!.text).toBe('# Title\n\nParagraph');
		});

		it('parses CSV with table extraction', async () => {
			const content = Buffer.from('name,age\nAlice,30\nBob,25');
			const result = await parseLocally(content, 'text/csv', 'data.csv');
			expect(result!.text).toBe('name,age\nAlice,30\nBob,25');
			expect(result!.tables).toHaveLength(1);
			expect(result!.tables![0].rows).toHaveLength(3);
			expect(result!.tables![0].rows[0]).toEqual(['name', 'age']);
		});

		it('parses valid JSON', async () => {
			const content = Buffer.from('{"key": "value"}');
			const result = await parseLocally(
				content,
				'application/json',
				'data.json',
			);
			expect(result!.text).toBe('{"key": "value"}');
			expect(result!.warnings).toHaveLength(0);
		});

		it('warns on invalid JSON', async () => {
			const content = Buffer.from('{invalid json');
			const result = await parseLocally(
				content,
				'application/json',
				'bad.json',
			);
			expect(result!.text).toBe('{invalid json');
			expect(result!.warnings).toContain('Invalid JSON structure');
		});

		it('parses XML', async () => {
			const content = Buffer.from('<root><item>hello</item></root>');
			const result = await parseLocally(
				content,
				'application/xml',
				'data.xml',
			);
			expect(result!.text).toContain('<root>');
			expect(result!.warnings).toHaveLength(0);
		});

		it('warns on invalid XML', async () => {
			const content = Buffer.from('this is not xml at all');
			const result = await parseLocally(content, 'text/xml', 'bad.xml');
			expect(result!.warnings).toContain(
				'Content does not appear to be valid XML',
			);
		});
	});

	describe('DOCX format', () => {
		it('returns null for empty/invalid buffer', async () => {
			const result = await parseLocally(
				Buffer.from('not a docx'),
				'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
				'bad.docx',
			);
			expect(result).toBeNull();
		});
	});

	describe('XLSX format', () => {
		it('returns null for truly empty buffer', async () => {
			const result = await parseLocally(
				Buffer.alloc(0),
				'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
				'empty.xlsx',
			);
			expect(result).toBeNull();
		});
	});

	describe('unsupported formats', () => {
		it('returns null for PDF', async () => {
			const result = await parseLocally(
				Buffer.from('%PDF-1.4'),
				'application/pdf',
				'doc.pdf',
			);
			expect(result).toBeNull();
		});

		it('returns null for images', async () => {
			const result = await parseLocally(
				Buffer.from([0x89, 0x50, 0x4e, 0x47]),
				'image/png',
				'img.png',
			);
			expect(result).toBeNull();
		});
	});
});

describe('canParseLocally', () => {
	it('returns true for text formats', () => {
		expect(canParseLocally('text/plain')).toBe(true);
		expect(canParseLocally('text/csv')).toBe(true);
		expect(canParseLocally('application/json')).toBe(true);
		expect(canParseLocally('text/xml')).toBe(true);
		expect(canParseLocally('application/xml')).toBe(true);
		expect(canParseLocally('text/markdown')).toBe(true);
	});

	it('returns true for DOCX/XLSX', () => {
		expect(
			canParseLocally(
				'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
			),
		).toBe(true);
		expect(
			canParseLocally(
				'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			),
		).toBe(true);
	});

	it('returns false for PDF/images', () => {
		expect(canParseLocally('application/pdf')).toBe(false);
		expect(canParseLocally('image/png')).toBe(false);
		expect(canParseLocally('image/jpeg')).toBe(false);
	});
});

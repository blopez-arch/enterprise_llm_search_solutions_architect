/**
 * Local file parsers for text extraction.
 * Handles text-based formats (TXT, MD, CSV, JSON, XML) and binary formats (DOCX, XLSX).
 * Falls back gracefully — returns null on parse failure.
 */

import mammoth from 'mammoth';
import * as XLSX from 'xlsx';

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface ParseResult {
	text: string;
	tables?: Array<{
		tableIndex: number;
		sheetName?: string;
		rows: string[][];
	}>;
	warnings: string[];
}

// ─── MIME type → parser routing ─────────────────────────────────────────────────

const TEXT_MIME_TYPES = new Set([
	'text/plain',
	'text/markdown',
	'text/csv',
	'text/xml',
	'application/json',
	'application/xml',
	'text/html',
]);

const DOCX_MIME =
	'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX_MIME =
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const XLS_MIME = 'application/vnd.ms-excel';

/**
 * Parse file content using a local parser based on MIME type.
 * Returns null if parsing fails or the format is not supported locally.
 */
export async function parseLocally(
	content: Buffer,
	mimeType: string,
	fileName: string,
): Promise<ParseResult | null> {
	const normalized = mimeType.toLowerCase();

	if (TEXT_MIME_TYPES.has(normalized)) {
		return parseText(content, normalized);
	}

	if (normalized === DOCX_MIME) {
		return parseDocx(content);
	}

	if (normalized === XLSX_MIME || normalized === XLS_MIME) {
		return parseXlsx(content, fileName);
	}

	return null;
}

// ─── Text-based parsers ─────────────────────────────────────────────────────────

function parseText(content: Buffer, mimeType: string): ParseResult {
	const text = content.toString('utf-8');
	const warnings: string[] = [];

	// For CSV, also extract as table
	if (mimeType === 'text/csv') {
		const rows = parseCsvRows(text);
		return {
			text,
			tables: [{ tableIndex: 0, rows }],
			warnings,
		};
	}

	// Validate JSON
	if (mimeType === 'application/json') {
		try {
			JSON.parse(text);
		} catch {
			warnings.push('Invalid JSON structure');
		}
	}

	// Validate XML
	if (mimeType === 'application/xml' || mimeType === 'text/xml') {
		if (!text.includes('<') || !text.includes('>')) {
			warnings.push('Content does not appear to be valid XML');
		}
	}

	return { text, warnings };
}

function parseCsvRows(text: string): string[][] {
	return text
		.split('\n')
		.filter((line) => line.trim().length > 0)
		.map((line) => line.split(',').map((cell) => cell.trim()));
}

// ─── DOCX parser ────────────────────────────────────────────────────────────────

async function parseDocx(content: Buffer): Promise<ParseResult | null> {
	try {
		const result = await mammoth.extractRawText({ buffer: content });
		const warnings = result.messages
			.filter((m) => m.type === 'warning')
			.map((m) => m.message)
			.slice(0, 5);

		if (!result.value || result.value.trim().length === 0) {
			return null;
		}

		return { text: result.value, warnings };
	} catch {
		return null;
	}
}

// ─── XLSX parser ────────────────────────────────────────────────────────────────

function parseXlsx(content: Buffer, _fileName: string): ParseResult | null {
	try {
		const workbook = XLSX.read(content, { type: 'buffer' });
		const warnings: string[] = [];
		const tables: Array<{
			tableIndex: number;
			sheetName: string;
			rows: string[][];
		}> = [];
		const textParts: string[] = [];

		workbook.SheetNames.forEach((sheetName, idx) => {
			const sheet = workbook.Sheets[sheetName];
			if (!sheet) return;

			const rows: string[][] = XLSX.utils.sheet_to_json(sheet, {
				header: 1,
				defval: '',
			}) as string[][];

			// Filter out completely empty rows
			const nonEmptyRows = rows.filter((r) =>
				r.some((cell) => String(cell).trim().length > 0),
			);
			if (nonEmptyRows.length === 0) return;

			tables.push({
				tableIndex: idx,
				sheetName,
				rows: nonEmptyRows.map((r) => r.map(String)),
			});

			// Also produce text representation
			const csv = XLSX.utils.sheet_to_csv(sheet);
			if (csv.trim().length > 0) {
				textParts.push(`--- ${sheetName} ---\n${csv}`);
			}
		});

		if (tables.length === 0) {
			warnings.push('No data found in workbook');
			return null;
		}

		return {
			text: textParts.join('\n\n'),
			tables,
			warnings,
		};
	} catch {
		return null;
	}
}

/**
 * Check if a MIME type can be parsed locally.
 */
export function canParseLocally(mimeType: string): boolean {
	const normalized = mimeType.toLowerCase();
	return (
		TEXT_MIME_TYPES.has(normalized) ||
		normalized === DOCX_MIME ||
		normalized === XLSX_MIME ||
		normalized === XLS_MIME
	);
}

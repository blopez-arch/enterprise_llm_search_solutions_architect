/**
 * Chunking service — splits normalized text into ordered, persistible chunks.
 * Preserves document context, computes content hashes for idempotency,
 * and enriches metadata from the parent document.
 *
 * Does NOT generate embeddings or call Vertex AI.
 */

import { createHash } from 'node:crypto';

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface ChunkingConfig {
	readonly chunkSizeTarget: number;
	readonly overlapTarget: number;
	readonly strategy: string;
	readonly preserveHeadings: boolean;
	readonly preserveTables: boolean;
	readonly chunkingRuleVersionId: string;
}

export interface ChunkingInput {
	readonly normalizedTextId: string;
	readonly documentId: string;
	readonly documentVersionId: string;
	readonly text: string;
	readonly metadata?: DocumentEnrichmentMetadata;
}

export interface DocumentEnrichmentMetadata {
	readonly rfc?: string;
	readonly razonSocial?: string;
	readonly clientName?: string;
	readonly year?: number;
	readonly period?: string;
	readonly documentType?: string;
	readonly sourcePath?: string;
	readonly driveFileId?: string;
	readonly mimeType?: string;
	readonly folderName?: string;
}

export interface ChunkOutput {
	readonly ordinal: number;
	readonly text: string;
	readonly contentHash: string;
	readonly tokenCount: number;
	readonly startOffset: number;
	readonly endOffset: number;
	readonly pageStart: number | null;
	readonly pageEnd: number | null;
	readonly heading: string | null;
	readonly metadata: Record<string, unknown>;
	readonly readyForEmbedding: boolean;
}

export interface ChunkingResult {
	readonly normalizedTextId: string;
	readonly documentId: string;
	readonly documentVersionId: string;
	readonly chunkingRuleVersionId: string;
	readonly chunks: readonly ChunkOutput[];
	readonly durationMs: number;
	readonly errors: readonly string[];
}

// ─── Helpers ────────────────────────────────────────────────────────────────────

/** SHA-256 hex hash of content for idempotent deduplication. */
export function computeContentHash(text: string): string {
	return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** Approximate token count (~4 chars per token for Spanish/English mixed text). */
export function estimateTokenCount(text: string): number {
	return Math.ceil(text.length / 4);
}

// ─── Heading detection ──────────────────────────────────────────────────────────

const HEADING_PATTERN = /^#{1,6}\s+.+|^[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ\s\d.:\-]{2,80}$/m;

function detectHeading(text: string): string | null {
	const firstLine = text.split('\n')[0]?.trim() ?? '';
	if (HEADING_PATTERN.test(firstLine)) {
		return firstLine.replace(/^#+\s+/, '');
	}
	return null;
}

// ─── Table boundary detection ───────────────────────────────────────────────────

const TABLE_ROW_PATTERN = /^\|.+\|$/m;

function isInsideTable(text: string, position: number): boolean {
	const lineStart = text.lastIndexOf('\n', position) + 1;
	const lineEnd = text.indexOf('\n', position);
	const line = text.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
	return TABLE_ROW_PATTERN.test(line);
}

// ─── Core splitting logic ───────────────────────────────────────────────────────

/**
 * Split text into chunks respecting configured size and overlap.
 * Optionally preserves heading and table boundaries.
 */
export function splitText(text: string, config: ChunkingConfig): ChunkOutput[] {
	if (!text || text.trim().length === 0) {
		return [];
	}

	const { chunkSizeTarget, overlapTarget, preserveHeadings, preserveTables } =
		config;
	const chunks: ChunkOutput[] = [];
	let position = 0;
	let ordinal = 0;

	while (position < text.length) {
		let end = Math.min(position + chunkSizeTarget, text.length);

		// If not at end, try to break at a paragraph/sentence boundary
		if (end < text.length) {
			end = findBreakPoint(
				text,
				position,
				end,
				preserveHeadings,
				preserveTables,
			);
		}

		const chunkText = text.slice(position, end);
		const heading = detectHeading(chunkText);
		const contentHash = computeContentHash(chunkText);
		const tokenCount = estimateTokenCount(chunkText);

		chunks.push({
			ordinal,
			text: chunkText,
			contentHash,
			tokenCount,
			startOffset: position,
			endOffset: end,
			pageStart: null,
			pageEnd: null,
			heading,
			metadata: {},
			readyForEmbedding: chunkText.trim().length > 0,
		});

		ordinal++;
		// Advance: if we reached the end, stop; otherwise apply overlap
		if (end >= text.length) break;
		const advance = end - position - overlapTarget;
		position += Math.max(advance, 1);
	}

	return chunks;
}

/**
 * Find a good break point near `end` by looking for paragraph breaks,
 * then sentence ends, then word boundaries.
 */
function findBreakPoint(
	text: string,
	start: number,
	end: number,
	preserveHeadings: boolean,
	preserveTables: boolean,
): number {
	// Don't break inside tables if configured
	if (preserveTables && isInsideTable(text, end)) {
		const tableEnd = text.indexOf('\n\n', end);
		if (tableEnd !== -1 && tableEnd - start <= end - start + 200) {
			return tableEnd;
		}
	}

	// Look for paragraph boundary (double newline) within last 20% of chunk
	const searchStart = start + Math.floor((end - start) * 0.8);
	const paragraphBreak = findLastPattern(text, '\n\n', searchStart, end);
	if (paragraphBreak !== -1) return paragraphBreak + 2;

	// Look for heading boundary if preserving headings
	if (preserveHeadings) {
		const headingBreak = findLastNewlineBeforeHeading(
			text,
			searchStart,
			end,
		);
		if (headingBreak !== -1) return headingBreak;
	}

	// Look for sentence end (. ! ?)
	const sentenceEnd = findLastSentenceEnd(text, searchStart, end);
	if (sentenceEnd !== -1) return sentenceEnd + 1;

	// Fall back to word boundary
	const wordBreak = text.lastIndexOf(' ', end);
	if (wordBreak > start) return wordBreak + 1;

	return end;
}

function findLastPattern(
	text: string,
	pattern: string,
	start: number,
	end: number,
): number {
	const searchArea = text.slice(start, end);
	const idx = searchArea.lastIndexOf(pattern);
	return idx === -1 ? -1 : start + idx;
}

function findLastNewlineBeforeHeading(
	text: string,
	start: number,
	end: number,
): number {
	const searchArea = text.slice(start, end);
	const lines = searchArea.split('\n');
	let offset = start;
	let lastHeadingOffset = -1;
	for (const line of lines) {
		if (HEADING_PATTERN.test(line.trim()) && offset > start) {
			lastHeadingOffset = offset;
		}
		offset += line.length + 1;
	}
	return lastHeadingOffset;
}

function findLastSentenceEnd(text: string, start: number, end: number): number {
	const searchArea = text.slice(start, end);
	const match = searchArea.match(/.*[.!?]\s/s);
	if (match && match.index !== undefined) {
		return start + match.index + match[0].length - 1;
	}
	return -1;
}

// ─── Orchestrator ───────────────────────────────────────────────────────────────

/**
 * Run the full chunking pipeline on a single normalized text.
 * Returns chunk outputs ready for persistence.
 */
export function chunkDocument(
	input: ChunkingInput,
	config: ChunkingConfig,
): ChunkingResult {
	const startTime = Date.now();
	const errors: string[] = [];

	if (!input.text || input.text.trim().length === 0) {
		return {
			normalizedTextId: input.normalizedTextId,
			documentId: input.documentId,
			documentVersionId: input.documentVersionId,
			chunkingRuleVersionId: config.chunkingRuleVersionId,
			chunks: [],
			durationMs: Date.now() - startTime,
			errors: ['Empty or whitespace-only input text'],
		};
	}

	let chunks: ChunkOutput[];
	try {
		chunks = splitText(input.text, config);
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		return {
			normalizedTextId: input.normalizedTextId,
			documentId: input.documentId,
			documentVersionId: input.documentVersionId,
			chunkingRuleVersionId: config.chunkingRuleVersionId,
			chunks: [],
			durationMs: Date.now() - startTime,
			errors: [`Chunking failed: ${message}`],
		};
	}

	// Enrich metadata from document context
	if (input.metadata) {
		chunks = chunks.map((chunk) => ({
			...chunk,
			metadata: buildEnrichedMetadata(input.metadata!),
		}));
	}

	return {
		normalizedTextId: input.normalizedTextId,
		documentId: input.documentId,
		documentVersionId: input.documentVersionId,
		chunkingRuleVersionId: config.chunkingRuleVersionId,
		chunks,
		durationMs: Date.now() - startTime,
		errors,
	};
}

function buildEnrichedMetadata(
	meta: DocumentEnrichmentMetadata,
): Record<string, unknown> {
	const result: Record<string, unknown> = {};
	if (meta.rfc) result.rfc = meta.rfc;
	if (meta.razonSocial) result.razonSocial = meta.razonSocial;
	if (meta.clientName) result.clientName = meta.clientName;
	if (meta.year) result.year = meta.year;
	if (meta.period) result.period = meta.period;
	if (meta.documentType) result.documentType = meta.documentType;
	if (meta.sourcePath) result.sourcePath = meta.sourcePath;
	if (meta.driveFileId) result.driveFileId = meta.driveFileId;
	if (meta.mimeType) result.mimeType = meta.mimeType;
	if (meta.folderName) result.folderName = meta.folderName;
	return result;
}

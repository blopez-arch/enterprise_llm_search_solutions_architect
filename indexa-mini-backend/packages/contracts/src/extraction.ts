/**
 * Extraction contracts.
 * Defines the normalized output of the document extraction pipeline stage,
 * the method resolver types, and error structures for extraction failures.
 */

// ─── ExtractionMethod ───────────────────────────────────────────────────────────
/**
 * Method used to extract text/content from a source file.
 * Determined by the extraction resolver based on mimeType and configuration.
 */
export type ExtractionMethod =
	| 'drive_export'
	| 'local_parser'
	| 'document_ai_ocr'
	| 'document_ai_layout'
	| 'metadata_only';

/** All valid extraction methods for runtime validation. */
export const EXTRACTION_METHODS: readonly ExtractionMethod[] = [
	'drive_export',
	'local_parser',
	'document_ai_ocr',
	'document_ai_layout',
	'metadata_only',
] as const;

// ─── ExtractionStatus ───────────────────────────────────────────────────────────
/**
 * Status of a single document's extraction attempt.
 */
export type ExtractionStatus =
	| 'pending'
	| 'extracting'
	| 'extracted'
	| 'not_readable'
	| 'unsupported'
	| 'failed';

/** All valid extraction statuses for runtime validation. */
export const EXTRACTION_STATUSES: readonly ExtractionStatus[] = [
	'pending',
	'extracting',
	'extracted',
	'not_readable',
	'unsupported',
	'failed',
] as const;

// ─── ExtractionError ────────────────────────────────────────────────────────────
/**
 * Sanitized error from extraction.
 * Never contains raw stack traces or sensitive provider details in message.
 */
export interface ExtractionError {
	/** Machine-readable error code (e.g. 'DOCAI_TIMEOUT', 'PARSE_FAILED'). */
	readonly code: string;
	/** Human-safe error message (no secrets, no raw stack traces). */
	readonly message: string;
	/** Whether the operation can be retried. */
	readonly retryable: boolean;
	/** Which provider produced the error. */
	readonly provider?: 'local' | 'drive' | 'document_ai';
}

// ─── ExtractedPage ──────────────────────────────────────────────────────────────
/** A single page of extracted text. */
export interface ExtractedPage {
	readonly pageNumber: number;
	readonly text?: string;
}

// ─── ExtractedSection ───────────────────────────────────────────────────────────
/** A logical section within the extracted document. */
export interface ExtractedSection {
	readonly title?: string;
	readonly text: string;
	readonly pageStart?: number;
	readonly pageEnd?: number;
}

// ─── ExtractedTable ─────────────────────────────────────────────────────────────
/** A table extracted from the document. */
export interface ExtractedTable {
	readonly tableIndex: number;
	readonly pageNumber?: number;
	readonly sheetName?: string;
	readonly rows: string[][];
}

// ─── ExtractedDocument ──────────────────────────────────────────────────────────
/**
 * Normalized output contract for the extraction stage.
 * This is what PVTT-216 (extraction implementation) must produce per file.
 * Downstream stages (chunking, embeddings) consume this structure.
 */
export interface ExtractedDocument {
	/** Google Drive file ID. */
	readonly driveFileId: string;
	/** Original file name. */
	readonly fileName: string;
	/** MIME type of the source file. */
	readonly mimeType: string;
	/** Logical path within the Shared Drive. */
	readonly sourcePath: string;
	/** Web view link (optional). */
	readonly webViewLink?: string;
	/** Last modified time as ISO string. */
	readonly modifiedTime?: string;
	/** File size in bytes (string from Drive API). */
	readonly size?: string;
	/** Current extraction status. */
	readonly extractionStatus: ExtractionStatus;
	/** Method used for extraction. */
	readonly extractionMethod: ExtractionMethod;
	/** Full extracted text (when available). */
	readonly text?: string;
	/** Per-page extracted text (for multi-page documents). */
	readonly pages?: readonly ExtractedPage[];
	/** Logical sections detected in the document. */
	readonly sections?: readonly ExtractedSection[];
	/** Tables extracted from the document. */
	readonly tables?: readonly ExtractedTable[];
	/** Arbitrary metadata preserved from discovery/extraction. */
	readonly metadata: Record<string, unknown>;
	/** Non-fatal warnings produced during extraction. */
	readonly warnings: string[];
	/** Error details if extraction failed. */
	readonly error?: ExtractionError;
}

// ─── Helpers ────────────────────────────────────────────────────────────────────

/** Whether the document is ready to advance to chunking. */
export function isReadyForChunking(doc: ExtractedDocument): boolean {
	return doc.extractionStatus === 'extracted' && doc.text != null;
}

/** Whether the document should be marked as terminal (no further processing). */
export function isTerminalExtractionStatus(status: ExtractionStatus): boolean {
	return status === 'not_readable' || status === 'unsupported' || status === 'failed';
}

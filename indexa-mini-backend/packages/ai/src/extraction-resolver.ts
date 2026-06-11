/**
 * Extraction method resolver.
 * Pure function that determines which extraction strategy to use for a given file
 * based on its MIME type and optional configuration overrides.
 */

import type { ExtractionMethod } from '@indexa/contracts';

// ─── MIME type classification ───────────────────────────────────────────────────

/** Google Workspace native types exportable via Drive API. */
const DRIVE_EXPORT_MIME_TYPES = new Set([
	'application/vnd.google-apps.document',
	'application/vnd.google-apps.spreadsheet',
	'application/vnd.google-apps.presentation',
]);

/** Simple text/structured formats parseable locally. */
const LOCAL_PARSER_MIME_TYPES = new Set([
	'text/plain',
	'text/markdown',
	'text/csv',
	'application/json',
	'application/xml',
	'text/xml',
	'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // DOCX
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // XLSX
	'application/vnd.ms-excel', // XLS
	'application/msword', // DOC (legacy)
]);

/** Types that require Document AI OCR (scanned/image-based). */
const DOCUMENT_AI_OCR_MIME_TYPES = new Set([
	'application/pdf',
	'image/png',
	'image/jpeg',
	'image/tiff',
	'image/gif',
	'image/bmp',
	'image/webp',
]);

/** Types that require Document AI Layout Parser (complex visual layout). */
const DOCUMENT_AI_LAYOUT_MIME_TYPES = new Set([
	'application/vnd.openxmlformats-officedocument.presentationml.presentation', // PPTX
	'application/vnd.ms-powerpoint', // PPT legacy
]);

// ─── Configuration ──────────────────────────────────────────────────────────────

/** Configuration for the extraction resolver. */
export interface ExtractionResolverConfig {
	/**
	 * Whether to prefer Document AI Layout over OCR for PDFs.
	 * Use when documents have complex visual structure (tables, columns).
	 * Default: false (use OCR).
	 */
	readonly preferLayoutForPdf?: boolean;

	/**
	 * MIME types to force through Document AI Layout.
	 * Overrides the default local_parser classification.
	 */
	readonly forceDocumentAiLayout?: readonly string[];

	/**
	 * MIME types to force through local parser.
	 * Overrides the default Document AI classification.
	 */
	readonly forceLocalParser?: readonly string[];

	/**
	 * Whether complex HTML should use Document AI Layout.
	 * Default: true.
	 */
	readonly useDocumentAiForHtml?: boolean;
}

// ─── Resolver ───────────────────────────────────────────────────────────────────

/**
 * Resolves the extraction method for a file based on its MIME type.
 *
 * Decision rule:
 * 1. Google Workspace native → drive_export
 * 2. Simple text/structured → local_parser
 * 3. PDF/images → document_ai_ocr (or document_ai_layout if configured)
 * 4. Complex visual (PPTX) → document_ai_layout
 * 5. HTML → document_ai_layout or local_parser depending on config
 * 6. Unknown → unsupported (metadata_only)
 *
 * @param mimeType - The MIME type of the file
 * @param config - Optional resolver configuration
 * @returns The recommended extraction method
 */
export function resolveExtractionMethod(
	mimeType: string,
	config?: ExtractionResolverConfig,
): ExtractionMethod {
	const normalized = mimeType.trim().toLowerCase();

	// Config overrides first
	if (config?.forceDocumentAiLayout?.includes(normalized)) {
		return 'document_ai_layout';
	}
	if (config?.forceLocalParser?.includes(normalized)) {
		return 'local_parser';
	}

	// Google Workspace native types → Drive export
	if (DRIVE_EXPORT_MIME_TYPES.has(normalized)) {
		return 'drive_export';
	}

	// HTML handling
	if (normalized === 'text/html' || normalized === 'application/xhtml+xml') {
		return config?.useDocumentAiForHtml !== false
			? 'document_ai_layout'
			: 'local_parser';
	}

	// Simple text/structured → local parser
	if (LOCAL_PARSER_MIME_TYPES.has(normalized)) {
		return 'local_parser';
	}

	// PDF/images → Document AI OCR (or Layout if configured)
	if (DOCUMENT_AI_OCR_MIME_TYPES.has(normalized)) {
		if (normalized === 'application/pdf' && config?.preferLayoutForPdf) {
			return 'document_ai_layout';
		}
		return 'document_ai_ocr';
	}

	// Complex visual layout types → Document AI Layout
	if (DOCUMENT_AI_LAYOUT_MIME_TYPES.has(normalized)) {
		return 'document_ai_layout';
	}

	// Unknown/unsupported
	return 'metadata_only';
}

/**
 * Checks whether a MIME type is supported for extraction.
 */
export function isSupportedMimeType(mimeType: string): boolean {
	const method = resolveExtractionMethod(mimeType);
	return method !== 'metadata_only';
}

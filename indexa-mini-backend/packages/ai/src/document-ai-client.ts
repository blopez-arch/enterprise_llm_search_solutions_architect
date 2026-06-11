/**
 * Document AI client wrapper.
 * Provides a normalized interface over Google Cloud Document AI processors
 * for OCR and Layout parsing. Maps provider errors to ExtractionError.
 */

import type {
	ExtractionError,
	ExtractedPage,
	ExtractedTable,
} from '@indexa/contracts';

// ─── Configuration ──────────────────────────────────────────────────────────────

/** Configuration for the Document AI client. Read from environment. */
export interface DocumentAiConfig {
	/** GCP project ID. */
	readonly projectId: string;
	/** Document AI location (e.g. 'us', 'eu'). */
	readonly location: string;
	/** OCR processor ID. */
	readonly ocrProcessorId: string;
	/** Layout processor ID. */
	readonly layoutProcessorId: string;
	/** Optional: GCS input bucket for batch processing. */
	readonly inputBucket?: string;
	/** Optional: GCS output bucket for batch processing. */
	readonly outputBucket?: string;
}

/** Input for a Document AI processing request. */
export interface DocumentAiProcessRequest {
	/** Raw document content as Buffer. */
	readonly content: Buffer;
	/** MIME type of the document. */
	readonly mimeType: string;
	/** Whether to use Layout processor instead of OCR. */
	readonly useLayout?: boolean;
}

/** Normalized result from Document AI processing. */
export interface DocumentAiResult {
	/** Full concatenated text. */
	readonly text: string;
	/** Per-page text extraction. */
	readonly pages: ExtractedPage[];
	/** Tables detected in the document. */
	readonly tables: ExtractedTable[];
	/** Average OCR confidence (0-1). */
	readonly confidence?: number;
	/** Number of pages processed. */
	readonly pageCount: number;
}

// ─── Error codes ────────────────────────────────────────────────────────────────

const ERROR_CODES = {
	TIMEOUT: 'DOCAI_TIMEOUT',
	QUOTA_EXCEEDED: 'DOCAI_QUOTA_EXCEEDED',
	INVALID_DOCUMENT: 'DOCAI_INVALID_DOCUMENT',
	PROCESSOR_NOT_FOUND: 'DOCAI_PROCESSOR_NOT_FOUND',
	PERMISSION_DENIED: 'DOCAI_PERMISSION_DENIED',
	INTERNAL: 'DOCAI_INTERNAL_ERROR',
	UNKNOWN: 'DOCAI_UNKNOWN_ERROR',
} as const;

// ─── Client ─────────────────────────────────────────────────────────────────────

/**
 * Wrapper around Google Cloud Document AI.
 * Handles processor selection, request formatting, response normalization,
 * and error sanitization.
 */
export class DocumentAiClient {
	private readonly config: DocumentAiConfig;

	constructor(config: DocumentAiConfig) {
		this.config = config;
	}

	/**
	 * Process a document using Document AI.
	 * Selects OCR or Layout processor based on request options.
	 *
	 * @throws Never throws directly — returns ExtractionError on failure.
	 */
	async processDocument(
		request: DocumentAiProcessRequest,
	): Promise<{ ok: true; result: DocumentAiResult } | { ok: false; error: ExtractionError }> {
		const processorId = request.useLayout
			? this.config.layoutProcessorId
			: this.config.ocrProcessorId;

		const processorName = this.buildProcessorName(processorId);

		try {
			const { DocumentProcessorServiceClient } = await import(
				'@google-cloud/documentai'
			);
			const client = new DocumentProcessorServiceClient();

			const [response] = await client.processDocument({
				name: processorName,
				rawDocument: {
					content: request.content.toString('base64'),
					mimeType: request.mimeType,
				},
			});

			const document = response.document;
			if (!document) {
				return {
					ok: false,
					error: {
						code: ERROR_CODES.INVALID_DOCUMENT,
						message: 'Document AI returned empty document response',
						retryable: false,
						provider: 'document_ai',
					},
				};
			}

			const result = this.normalizeResponse(document);
			return { ok: true, result };
		} catch (err: unknown) {
			return { ok: false, error: this.mapError(err) };
		}
	}

	/** Build the full processor resource name. */
	private buildProcessorName(processorId: string): string {
		return `projects/${this.config.projectId}/locations/${this.config.location}/processors/${processorId}`;
	}

	/** Normalize Document AI response to our standard format. */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	private normalizeResponse(document: any): DocumentAiResult {
		const text = document.text ?? '';
		const pages: ExtractedPage[] = [];
		const tables: ExtractedTable[] = [];
		let totalConfidence = 0;
		let confidenceCount = 0;

		if (document.pages) {
			for (let i = 0; i < document.pages.length; i++) {
				const page = document.pages[i];
				const pageText = this.extractPageText(page, text);
				pages.push({ pageNumber: i + 1, text: pageText });

				if (page.detectedLanguages?.length) {
					for (const lang of page.detectedLanguages) {
						if (lang.confidence != null) {
							totalConfidence += lang.confidence;
							confidenceCount++;
						}
					}
				}

				// Extract tables from page
				if (page.tables) {
					for (let t = 0; t < page.tables.length; t++) {
						const table = page.tables[t];
						const rows = this.extractTableRows(table, text);
						tables.push({
							tableIndex: tables.length,
							pageNumber: i + 1,
							rows,
						});
					}
				}
			}
		}

		return {
			text,
			pages,
			tables,
			confidence: confidenceCount > 0 ? totalConfidence / confidenceCount : undefined,
			pageCount: pages.length,
		};
	}

	/** Extract text for a single page using text anchors. */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	private extractPageText(page: any, fullText: string): string {
		if (!page.layout?.textAnchor?.textSegments?.length) {
			return '';
		}
		return page.layout.textAnchor.textSegments
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			.map((seg: any) => {
				const start = Number(seg.startIndex ?? 0);
				const end = Number(seg.endIndex ?? 0);
				return fullText.slice(start, end);
			})
			.join('');
	}

	/** Extract table rows from a Document AI table structure. */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	private extractTableRows(table: any, fullText: string): string[][] {
		const rows: string[][] = [];
		const allRows = [...(table.headerRows ?? []), ...(table.bodyRows ?? [])];
		for (const row of allRows) {
			const cells: string[] = [];
			for (const cell of row.cells ?? []) {
				const cellText = cell.layout?.textAnchor?.textSegments
					// eslint-disable-next-line @typescript-eslint/no-explicit-any
					?.map((seg: any) => {
						const start = Number(seg.startIndex ?? 0);
						const end = Number(seg.endIndex ?? 0);
						return fullText.slice(start, end);
					})
					.join('')
					.trim() ?? '';
				cells.push(cellText);
			}
			rows.push(cells);
		}
		return rows;
	}

	/** Map provider errors to sanitized ExtractionError. */
	private mapError(err: unknown): ExtractionError {
		if (err instanceof Error) {
			const message = err.message.toLowerCase();

			if (message.includes('deadline') || message.includes('timeout')) {
				return { code: ERROR_CODES.TIMEOUT, message: 'Document AI processing timed out', retryable: true, provider: 'document_ai' };
			}
			if (message.includes('quota') || message.includes('resource_exhausted')) {
				return { code: ERROR_CODES.QUOTA_EXCEEDED, message: 'Document AI quota exceeded', retryable: true, provider: 'document_ai' };
			}
			if (message.includes('not found') || message.includes('404')) {
				return { code: ERROR_CODES.PROCESSOR_NOT_FOUND, message: 'Document AI processor not found', retryable: false, provider: 'document_ai' };
			}
			if (message.includes('permission') || message.includes('403')) {
				return { code: ERROR_CODES.PERMISSION_DENIED, message: 'Document AI permission denied', retryable: false, provider: 'document_ai' };
			}
			if (message.includes('invalid') || message.includes('bad request')) {
				return { code: ERROR_CODES.INVALID_DOCUMENT, message: 'Document rejected by Document AI', retryable: false, provider: 'document_ai' };
			}
		}

		return { code: ERROR_CODES.UNKNOWN, message: 'Document AI processing failed', retryable: false, provider: 'document_ai' };
	}
}

/**
 * Create DocumentAiConfig from environment variables.
 * Throws if required variables are missing.
 */
export function createDocumentAiConfigFromEnv(): DocumentAiConfig {
	const projectId = process.env.DOCUMENT_AI_PROJECT_ID;
	const location = process.env.DOCUMENT_AI_LOCATION;
	const ocrProcessorId = process.env.DOCUMENT_AI_OCR_PROCESSOR_ID;
	const layoutProcessorId = process.env.DOCUMENT_AI_LAYOUT_PROCESSOR_ID;

	if (!projectId || !location || !ocrProcessorId || !layoutProcessorId) {
		throw new Error(
			'Missing required Document AI environment variables: ' +
			'DOCUMENT_AI_PROJECT_ID, DOCUMENT_AI_LOCATION, DOCUMENT_AI_OCR_PROCESSOR_ID, DOCUMENT_AI_LAYOUT_PROCESSOR_ID',
		);
	}

	return {
		projectId,
		location,
		ocrProcessorId,
		layoutProcessorId,
		inputBucket: process.env.DOCUMENT_AI_INPUT_BUCKET,
		outputBucket: process.env.DOCUMENT_AI_OUTPUT_BUCKET,
	};
}

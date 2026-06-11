/**
 * Extraction orchestrator.
 * Coordinates: resolve method → execute extraction → normalize output.
 * Does NOT implement chunking, embeddings, or vector indexing.
 */

import type {
	ExtractionMethod,
	ExtractionStatus,
	ExtractedDocument,
} from '@indexa/contracts';
import {
	resolveExtractionMethod,
	type ExtractionResolverConfig,
} from './extraction-resolver.js';
import {
	DocumentAiClient,
	type DocumentAiConfig,
	type DocumentAiResult,
} from './document-ai-client.js';
import { parseLocally } from './local-parsers.js';

// ─── Types ──────────────────────────────────────────────────────────────────────

/** Input for extraction: minimal file info from discovery/Drive. */
export interface ExtractionInput {
	readonly driveFileId: string;
	readonly fileName: string;
	readonly mimeType: string;
	readonly sourcePath: string;
	readonly webViewLink?: string;
	readonly modifiedTime?: string;
	readonly size?: string;
	readonly metadata?: Record<string, unknown>;
}

/** Provider for fetching file content (Drive export or direct download). */
export interface ContentProvider {
	/** Fetch file content as Buffer. Returns null if not available. */
	fetchContent(driveFileId: string, mimeType: string): Promise<Buffer | null>;
	/** Export Google Workspace file as text. */
	exportAsText(
		driveFileId: string,
		exportMimeType: string,
	): Promise<string | null>;
}

/** Configuration for the extraction service. */
export interface ExtractionServiceConfig {
	readonly documentAi: DocumentAiConfig;
	readonly resolver?: ExtractionResolverConfig;
	/** Whether to mark as not_readable on Document AI failure. Default: true. */
	readonly markUnreadableOnDocAiFailure?: boolean;
}

// ─── Service ────────────────────────────────────────────────────────────────────

/**
 * Orchestrates document extraction.
 * Given a file reference and content provider, produces an ExtractedDocument.
 */
export class ExtractionService {
	private readonly docAiClient: DocumentAiClient;
	private readonly config: ExtractionServiceConfig;

	constructor(config: ExtractionServiceConfig) {
		this.config = config;
		this.docAiClient = new DocumentAiClient(config.documentAi);
	}

	/**
	 * Extract content from a single file.
	 * Returns a normalized ExtractedDocument regardless of outcome.
	 */
	async extract(
		input: ExtractionInput,
		contentProvider: ContentProvider,
	): Promise<ExtractedDocument> {
		const method = resolveExtractionMethod(
			input.mimeType,
			this.config.resolver,
		);
		const baseDoc = this.buildBaseDocument(input, method);

		// Unsupported files: preserve metadata, skip extraction
		if (method === 'metadata_only') {
			return {
				...baseDoc,
				extractionStatus: 'unsupported',
				warnings: ['Unsupported MIME type: ' + input.mimeType],
			};
		}

		try {
			switch (method) {
				case 'drive_export':
					return await this.extractViaDriveExport(
						baseDoc,
						input,
						contentProvider,
					);
				case 'local_parser':
					return await this.extractViaLocalParser(
						baseDoc,
						input,
						contentProvider,
					);
				case 'document_ai_ocr':
				case 'document_ai_layout':
					return await this.extractViaDocumentAi(
						baseDoc,
						input,
						contentProvider,
						method,
					);
				default:
					return {
						...baseDoc,
						extractionStatus: 'unsupported',
						warnings: ['Unknown extraction method'],
					};
			}
		} catch (err: unknown) {
			return this.buildFailedDocument(baseDoc, err, method);
		}
	}

	private async extractViaDriveExport(
		baseDoc: ExtractedDocument,
		input: ExtractionInput,
		contentProvider: ContentProvider,
	): Promise<ExtractedDocument> {
		const exportMime = this.getExportMimeType(input.mimeType);
		const text = await contentProvider.exportAsText(
			input.driveFileId,
			exportMime,
		);

		if (text == null) {
			return {
				...baseDoc,
				extractionStatus: 'not_readable',
				warnings: ['Drive export returned no content'],
				error: {
					code: 'DRIVE_EXPORT_EMPTY',
					message: 'Drive export returned no content',
					retryable: true,
					provider: 'drive',
				},
			};
		}

		return {
			...baseDoc,
			extractionStatus: 'extracted',
			text,
			warnings: [],
		};
	}

	private async extractViaLocalParser(
		baseDoc: ExtractedDocument,
		input: ExtractionInput,
		contentProvider: ContentProvider,
	): Promise<ExtractedDocument> {
		const content = await contentProvider.fetchContent(
			input.driveFileId,
			input.mimeType,
		);

		if (content == null) {
			return {
				...baseDoc,
				extractionStatus: 'not_readable',
				warnings: ['Content fetch returned null'],
				error: {
					code: 'CONTENT_UNAVAILABLE',
					message: 'File content could not be fetched',
					retryable: true,
					provider: 'drive',
				},
			};
		}

		const parsed = await parseLocally(
			content,
			input.mimeType,
			input.fileName,
		);

		if (parsed == null) {
			return {
				...baseDoc,
				extractionStatus: 'not_readable',
				warnings: [
					'Local parser could not extract content from ' +
						input.mimeType,
				],
				error: {
					code: 'LOCAL_PARSE_FAILED',
					message: 'Local parser returned no content',
					retryable: false,
					provider: 'local',
				},
			};
		}

		return {
			...baseDoc,
			extractionStatus: 'extracted',
			text: parsed.text,
			tables: parsed.tables,
			warnings: parsed.warnings,
		};
	}

	private async extractViaDocumentAi(
		baseDoc: ExtractedDocument,
		input: ExtractionInput,
		contentProvider: ContentProvider,
		method: 'document_ai_ocr' | 'document_ai_layout',
	): Promise<ExtractedDocument> {
		const content = await contentProvider.fetchContent(
			input.driveFileId,
			input.mimeType,
		);

		if (content == null) {
			return {
				...baseDoc,
				extractionStatus: 'not_readable',
				warnings: [
					'Content fetch returned null for Document AI processing',
				],
				error: {
					code: 'CONTENT_UNAVAILABLE',
					message: 'File content could not be fetched',
					retryable: true,
					provider: 'drive',
				},
			};
		}

		const result = await this.docAiClient.processDocument({
			content,
			mimeType: input.mimeType,
			useLayout: method === 'document_ai_layout',
		});

		if (!result.ok) {
			const status: ExtractionStatus =
				this.config.markUnreadableOnDocAiFailure !== false
					? 'not_readable'
					: 'failed';
			return {
				...baseDoc,
				extractionStatus: status,
				warnings: [
					'Document AI processing failed: ' + result.error.code,
				],
				error: result.error,
			};
		}

		return this.buildExtractedFromDocAi(baseDoc, result.result);
	}

	private buildExtractedFromDocAi(
		baseDoc: ExtractedDocument,
		result: DocumentAiResult,
	): ExtractedDocument {
		return {
			...baseDoc,
			extractionStatus: 'extracted',
			text: result.text,
			pages: result.pages,
			tables: result.tables.length > 0 ? result.tables : undefined,
			warnings: [],
			metadata: {
				...baseDoc.metadata,
				docAiConfidence: result.confidence,
				docAiPageCount: result.pageCount,
			},
		};
	}

	private buildBaseDocument(
		input: ExtractionInput,
		method: ExtractionMethod,
	): ExtractedDocument {
		return {
			driveFileId: input.driveFileId,
			fileName: input.fileName,
			mimeType: input.mimeType,
			sourcePath: input.sourcePath,
			webViewLink: input.webViewLink,
			modifiedTime: input.modifiedTime,
			size: input.size,
			extractionStatus: 'extracting',
			extractionMethod: method,
			metadata: input.metadata ?? {},
			warnings: [],
		};
	}

	private buildFailedDocument(
		baseDoc: ExtractedDocument,
		err: unknown,
		method: ExtractionMethod,
	): ExtractedDocument {
		const message =
			err instanceof Error ? err.message : 'Unknown extraction error';
		const provider = method.startsWith('document_ai')
			? ('document_ai' as const)
			: method === 'drive_export'
				? ('drive' as const)
				: ('local' as const);

		return {
			...baseDoc,
			extractionStatus: 'failed',
			warnings: ['Extraction failed unexpectedly'],
			error: {
				code: 'EXTRACTION_UNEXPECTED',
				message: this.sanitizeErrorMessage(message),
				retryable: true,
				provider,
			},
		};
	}

	private getExportMimeType(mimeType: string): string {
		switch (mimeType) {
			case 'application/vnd.google-apps.document':
				return 'text/plain';
			case 'application/vnd.google-apps.spreadsheet':
				return 'text/csv';
			case 'application/vnd.google-apps.presentation':
				return 'text/plain';
			default:
				return 'text/plain';
		}
	}

	/** Remove potential sensitive info from error messages. */
	private sanitizeErrorMessage(message: string): string {
		// Remove file paths, URLs, and tokens
		return message
			.replace(/\/[^\s]+/g, '[path]')
			.replace(/https?:\/\/[^\s]+/g, '[url]')
			.replace(/Bearer\s+\S+/g, '[token]')
			.slice(0, 200);
	}
}

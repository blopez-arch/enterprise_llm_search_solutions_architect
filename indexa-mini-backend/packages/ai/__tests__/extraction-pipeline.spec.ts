import { describe, it, expect, vi } from 'vitest';
import {
	ExtractionService,
	type ContentProvider,
	type ExtractionInput,
} from '../src/extraction.service.js';
import type { ExtractionServiceConfig } from '../src/extraction.service.js';

const mockConfig: ExtractionServiceConfig = {
	documentAi: {
		projectId: 'test-project',
		location: 'us',
		ocrProcessorId: 'ocr-123',
		layoutProcessorId: 'layout-456',
	},
	markUnreadableOnDocAiFailure: true,
};

function makeInput(overrides: Partial<ExtractionInput> = {}): ExtractionInput {
	return {
		driveFileId: 'file-123',
		fileName: 'test.txt',
		mimeType: 'text/plain',
		sourcePath: '/docs/test.txt',
		...overrides,
	};
}

function makeContentProvider(
	opts: {
		fetchContent?: Buffer | null;
		exportAsText?: string | null;
	} = {},
): ContentProvider {
	return {
		fetchContent: vi.fn().mockResolvedValue(opts.fetchContent ?? null),
		exportAsText: vi.fn().mockResolvedValue(opts.exportAsText ?? null),
	};
}

describe('ExtractionService - full pipeline', () => {
	describe('drive_export path', () => {
		it('extracts Google Docs via drive export', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'application/vnd.google-apps.document',
				fileName: 'Report.gdoc',
			});
			const provider = makeContentProvider({
				exportAsText: 'Document content here',
			});

			const result = await service.extract(input, provider);

			expect(result.extractionMethod).toBe('drive_export');
			expect(result.extractionStatus).toBe('extracted');
			expect(result.text).toBe('Document content here');
			expect(provider.exportAsText).toHaveBeenCalledWith(
				'file-123',
				'text/plain',
			);
		});

		it('extracts Google Sheets via drive export', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'application/vnd.google-apps.spreadsheet',
				fileName: 'Budget.gsheet',
			});
			const provider = makeContentProvider({
				exportAsText: 'col1,col2\nval1,val2',
			});

			const result = await service.extract(input, provider);

			expect(result.extractionMethod).toBe('drive_export');
			expect(result.extractionStatus).toBe('extracted');
			expect(result.text).toBe('col1,col2\nval1,val2');
		});

		it('marks not_readable when drive export returns null', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'application/vnd.google-apps.document',
				fileName: 'Empty.gdoc',
			});
			const provider = makeContentProvider({ exportAsText: null });

			const result = await service.extract(input, provider);

			expect(result.extractionStatus).toBe('not_readable');
			expect(result.error?.provider).toBe('drive');
		});
	});

	describe('local_parser path', () => {
		it('extracts plain text files', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'text/plain',
				fileName: 'readme.txt',
			});
			const provider = makeContentProvider({
				fetchContent: Buffer.from('Hello world'),
			});

			const result = await service.extract(input, provider);

			expect(result.extractionMethod).toBe('local_parser');
			expect(result.extractionStatus).toBe('extracted');
			expect(result.text).toBe('Hello world');
		});

		it('extracts CSV with tables', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'text/csv',
				fileName: 'data.csv',
			});
			const provider = makeContentProvider({
				fetchContent: Buffer.from('a,b\n1,2'),
			});

			const result = await service.extract(input, provider);

			expect(result.extractionStatus).toBe('extracted');
			expect(result.tables).toBeDefined();
			expect(result.tables![0].rows).toHaveLength(2);
		});

		it('extracts JSON', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'application/json',
				fileName: 'config.json',
			});
			const provider = makeContentProvider({
				fetchContent: Buffer.from('{"key":"val"}'),
			});

			const result = await service.extract(input, provider);

			expect(result.extractionStatus).toBe('extracted');
			expect(result.text).toBe('{"key":"val"}');
		});

		it('marks not_readable when local parser fails on binary', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType:
					'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
				fileName: 'corrupted.docx',
			});
			const provider = makeContentProvider({
				fetchContent: Buffer.from('not a real docx'),
			});

			const result = await service.extract(input, provider);

			expect(result.extractionStatus).toBe('not_readable');
			expect(result.error?.code).toBe('LOCAL_PARSE_FAILED');
			expect(result.error?.provider).toBe('local');
		});

		it('marks not_readable when content unavailable', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'text/plain',
				fileName: 'missing.txt',
			});
			const provider = makeContentProvider({ fetchContent: null });

			const result = await service.extract(input, provider);

			expect(result.extractionStatus).toBe('not_readable');
			expect(result.error?.code).toBe('CONTENT_UNAVAILABLE');
		});
	});

	describe('document_ai path', () => {
		it('routes PDF to document_ai_ocr', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'application/pdf',
				fileName: 'invoice.pdf',
			});
			const provider = makeContentProvider({
				fetchContent: Buffer.from('%PDF-1.4'),
			});

			// Document AI will fail since no real processor — verify it maps to not_readable
			const result = await service.extract(input, provider);

			expect(result.extractionMethod).toBe('document_ai_ocr');
			// Will be failed or not_readable since mock client can't reach real API
			expect(['not_readable', 'failed']).toContain(
				result.extractionStatus,
			);
		});

		it('routes images to document_ai_ocr', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'image/png',
				fileName: 'scan.png',
			});
			const provider = makeContentProvider({
				fetchContent: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
			});

			const result = await service.extract(input, provider);

			expect(result.extractionMethod).toBe('document_ai_ocr');
			expect(['not_readable', 'failed']).toContain(
				result.extractionStatus,
			);
		});

		it('routes PPTX to document_ai_layout', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType:
					'application/vnd.openxmlformats-officedocument.presentationml.presentation',
				fileName: 'deck.pptx',
			});
			const provider = makeContentProvider({
				fetchContent: Buffer.from('fake pptx'),
			});

			const result = await service.extract(input, provider);

			expect(result.extractionMethod).toBe('document_ai_layout');
			expect(['not_readable', 'failed']).toContain(
				result.extractionStatus,
			);
		});

		it('marks not_readable when content unavailable for document AI', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'application/pdf',
				fileName: 'missing.pdf',
			});
			const provider = makeContentProvider({ fetchContent: null });

			const result = await service.extract(input, provider);

			expect(result.extractionStatus).toBe('not_readable');
			expect(result.error?.code).toBe('CONTENT_UNAVAILABLE');
		});
	});

	describe('unsupported formats', () => {
		it('marks unknown MIME types as unsupported with metadata_only', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'application/x-unknown-format',
				fileName: 'weird.xyz',
			});
			const provider = makeContentProvider();

			const result = await service.extract(input, provider);

			expect(result.extractionMethod).toBe('metadata_only');
			expect(result.extractionStatus).toBe('unsupported');
			expect(result.driveFileId).toBe('file-123');
			expect(result.fileName).toBe('weird.xyz');
			expect(result.metadata).toBeDefined();
		});
	});

	describe('error handling', () => {
		it('preserves file metadata on any failure', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({
				mimeType: 'text/plain',
				fileName: 'error.txt',
				sourcePath: '/path/to/error.txt',
				webViewLink: 'https://drive.google.com/file/123',
				modifiedTime: '2024-01-01T00:00:00Z',
				size: '1024',
			});
			const provider: ContentProvider = {
				fetchContent: vi
					.fn()
					.mockRejectedValue(new Error('Network error')),
				exportAsText: vi
					.fn()
					.mockRejectedValue(new Error('Network error')),
			};

			const result = await service.extract(input, provider);

			expect(result.extractionStatus).toBe('failed');
			expect(result.driveFileId).toBe('file-123');
			expect(result.fileName).toBe('error.txt');
			expect(result.sourcePath).toBe('/path/to/error.txt');
			expect(result.webViewLink).toBe(
				'https://drive.google.com/file/123',
			);
			expect(result.error?.retryable).toBe(true);
		});

		it('sanitizes error messages — no file paths or tokens', async () => {
			const service = new ExtractionService(mockConfig);
			const input = makeInput({ mimeType: 'text/plain' });
			const provider: ContentProvider = {
				fetchContent: vi
					.fn()
					.mockRejectedValue(
						new Error(
							'Failed at /home/user/secrets/key.json with Bearer sk-abc123',
						),
					),
				exportAsText: vi.fn(),
			};

			const result = await service.extract(input, provider);

			expect(result.error?.message).not.toContain('/home/user');
			expect(result.error?.message).not.toContain('Bearer');
			expect(result.error?.message).not.toContain('sk-abc123');
		});
	});
});

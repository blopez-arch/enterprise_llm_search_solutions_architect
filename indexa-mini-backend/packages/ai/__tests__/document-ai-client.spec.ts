import { describe, it, expect, vi } from 'vitest';
import { DocumentAiClient, type DocumentAiConfig } from '../src/document-ai-client.js';

const TEST_CONFIG: DocumentAiConfig = {
	projectId: 'test-project',
	location: 'us',
	ocrProcessorId: 'ocr-123',
	layoutProcessorId: 'layout-456',
};

// Mock the @google-cloud/documentai module
vi.mock('@google-cloud/documentai', () => ({
	DocumentProcessorServiceClient: vi.fn(),
}));

describe('DocumentAiClient', () => {
	describe('processDocument - failure handling', () => {
		it('maps timeout errors to DOCAI_TIMEOUT with retryable=true', async () => {
			const { DocumentProcessorServiceClient } = await import('@google-cloud/documentai');
			vi.mocked(DocumentProcessorServiceClient).mockImplementation(() => ({
				processDocument: vi.fn().mockRejectedValue(new Error('DEADLINE_EXCEEDED: deadline timeout')),
			}) as any);

			const client = new DocumentAiClient(TEST_CONFIG);
			const result = await client.processDocument({
				content: Buffer.from('test'),
				mimeType: 'application/pdf',
			});

			expect(result.ok).toBe(false);
			if (!result.ok) {
				expect(result.error.code).toBe('DOCAI_TIMEOUT');
				expect(result.error.retryable).toBe(true);
				expect(result.error.provider).toBe('document_ai');
			}
		});

		it('maps quota errors to DOCAI_QUOTA_EXCEEDED with retryable=true', async () => {
			const { DocumentProcessorServiceClient } = await import('@google-cloud/documentai');
			vi.mocked(DocumentProcessorServiceClient).mockImplementation(() => ({
				processDocument: vi.fn().mockRejectedValue(new Error('RESOURCE_EXHAUSTED: quota exceeded')),
			}) as any);

			const client = new DocumentAiClient(TEST_CONFIG);
			const result = await client.processDocument({
				content: Buffer.from('test'),
				mimeType: 'application/pdf',
			});

			expect(result.ok).toBe(false);
			if (!result.ok) {
				expect(result.error.code).toBe('DOCAI_QUOTA_EXCEEDED');
				expect(result.error.retryable).toBe(true);
			}
		});

		it('maps permission errors to DOCAI_PERMISSION_DENIED with retryable=false', async () => {
			const { DocumentProcessorServiceClient } = await import('@google-cloud/documentai');
			vi.mocked(DocumentProcessorServiceClient).mockImplementation(() => ({
				processDocument: vi.fn().mockRejectedValue(new Error('403 Permission denied')),
			}) as any);

			const client = new DocumentAiClient(TEST_CONFIG);
			const result = await client.processDocument({
				content: Buffer.from('test'),
				mimeType: 'application/pdf',
			});

			expect(result.ok).toBe(false);
			if (!result.ok) {
				expect(result.error.code).toBe('DOCAI_PERMISSION_DENIED');
				expect(result.error.retryable).toBe(false);
			}
		});

		it('maps unknown errors to DOCAI_UNKNOWN_ERROR', async () => {
			const { DocumentProcessorServiceClient } = await import('@google-cloud/documentai');
			vi.mocked(DocumentProcessorServiceClient).mockImplementation(() => ({
				processDocument: vi.fn().mockRejectedValue(new Error('something went wrong')),
			}) as any);

			const client = new DocumentAiClient(TEST_CONFIG);
			const result = await client.processDocument({
				content: Buffer.from('test'),
				mimeType: 'application/pdf',
			});

			expect(result.ok).toBe(false);
			if (!result.ok) {
				expect(result.error.code).toBe('DOCAI_UNKNOWN_ERROR');
				expect(result.error.provider).toBe('document_ai');
			}
		});

		it('handles empty document response', async () => {
			const { DocumentProcessorServiceClient } = await import('@google-cloud/documentai');
			vi.mocked(DocumentProcessorServiceClient).mockImplementation(() => ({
				processDocument: vi.fn().mockResolvedValue([{ document: null }]),
			}) as any);

			const client = new DocumentAiClient(TEST_CONFIG);
			const result = await client.processDocument({
				content: Buffer.from('test'),
				mimeType: 'application/pdf',
			});

			expect(result.ok).toBe(false);
			if (!result.ok) {
				expect(result.error.code).toBe('DOCAI_INVALID_DOCUMENT');
				expect(result.error.retryable).toBe(false);
			}
		});
	});

	describe('processDocument - success', () => {
		it('normalizes Document AI response correctly', async () => {
			const { DocumentProcessorServiceClient } = await import('@google-cloud/documentai');
			vi.mocked(DocumentProcessorServiceClient).mockImplementation(() => ({
				processDocument: vi.fn().mockResolvedValue([{
					document: {
						text: 'Hello World\nPage 2 text',
						pages: [
							{
								layout: {
									textAnchor: { textSegments: [{ startIndex: 0, endIndex: 11 }] },
								},
								detectedLanguages: [{ confidence: 0.95 }],
								tables: [],
							},
							{
								layout: {
									textAnchor: { textSegments: [{ startIndex: 12, endIndex: 23 }] },
								},
								detectedLanguages: [{ confidence: 0.9 }],
								tables: [],
							},
						],
					},
				}]),
			}) as any);

			const client = new DocumentAiClient(TEST_CONFIG);
			const result = await client.processDocument({
				content: Buffer.from('test'),
				mimeType: 'application/pdf',
			});

			expect(result.ok).toBe(true);
			if (result.ok) {
				expect(result.result.text).toBe('Hello World\nPage 2 text');
				expect(result.result.pageCount).toBe(2);
				expect(result.result.pages).toHaveLength(2);
				expect(result.result.pages[0].pageNumber).toBe(1);
				expect(result.result.pages[0].text).toBe('Hello World');
				expect(result.result.confidence).toBeCloseTo(0.925);
			}
		});

		it('uses layout processor when useLayout is true', async () => {
			const mockProcessDoc = vi.fn().mockResolvedValue([{
				document: { text: 'layout text', pages: [] },
			}]);
			const { DocumentProcessorServiceClient } = await import('@google-cloud/documentai');
			vi.mocked(DocumentProcessorServiceClient).mockImplementation(() => ({
				processDocument: mockProcessDoc,
			}) as any);

			const client = new DocumentAiClient(TEST_CONFIG);
			await client.processDocument({
				content: Buffer.from('test'),
				mimeType: 'application/pdf',
				useLayout: true,
			});

			expect(mockProcessDoc).toHaveBeenCalledWith(
				expect.objectContaining({
					name: 'projects/test-project/locations/us/processors/layout-456',
				}),
			);
		});
	});
});

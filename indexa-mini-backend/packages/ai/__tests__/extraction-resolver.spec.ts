import { describe, it, expect } from 'vitest';
import { resolveExtractionMethod, isSupportedMimeType } from '../src/extraction-resolver.js';

describe('resolveExtractionMethod', () => {
	describe('Google Workspace native types → drive_export', () => {
		it('Google Docs → drive_export', () => {
			expect(resolveExtractionMethod('application/vnd.google-apps.document')).toBe('drive_export');
		});

		it('Google Sheets → drive_export', () => {
			expect(resolveExtractionMethod('application/vnd.google-apps.spreadsheet')).toBe('drive_export');
		});

		it('Google Slides → drive_export', () => {
			expect(resolveExtractionMethod('application/vnd.google-apps.presentation')).toBe('drive_export');
		});
	});

	describe('Simple text/structured → local_parser', () => {
		it.each([
			'text/plain',
			'text/markdown',
			'text/csv',
			'application/json',
			'application/xml',
			'text/xml',
			'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
			'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		])('%s → local_parser', (mimeType) => {
			expect(resolveExtractionMethod(mimeType)).toBe('local_parser');
		});
	});

	describe('PDF/images → document_ai_ocr', () => {
		it.each([
			'application/pdf',
			'image/png',
			'image/jpeg',
			'image/tiff',
		])('%s → document_ai_ocr', (mimeType) => {
			expect(resolveExtractionMethod(mimeType)).toBe('document_ai_ocr');
		});

		it('PDF → document_ai_layout when preferLayoutForPdf is true', () => {
			expect(resolveExtractionMethod('application/pdf', { preferLayoutForPdf: true })).toBe('document_ai_layout');
		});
	});

	describe('Complex visual → document_ai_layout', () => {
		it('PPTX → document_ai_layout', () => {
			expect(
				resolveExtractionMethod('application/vnd.openxmlformats-officedocument.presentationml.presentation'),
			).toBe('document_ai_layout');
		});

		it('HTML → document_ai_layout by default', () => {
			expect(resolveExtractionMethod('text/html')).toBe('document_ai_layout');
		});

		it('HTML → local_parser when useDocumentAiForHtml is false', () => {
			expect(resolveExtractionMethod('text/html', { useDocumentAiForHtml: false })).toBe('local_parser');
		});
	});

	describe('Unknown → metadata_only', () => {
		it('unknown MIME type → metadata_only', () => {
			expect(resolveExtractionMethod('application/x-unknown-format')).toBe('metadata_only');
		});

		it('empty string → metadata_only', () => {
			expect(resolveExtractionMethod('')).toBe('metadata_only');
		});
	});

	describe('Config overrides', () => {
		it('forceDocumentAiLayout overrides local_parser', () => {
			expect(
				resolveExtractionMethod('text/plain', { forceDocumentAiLayout: ['text/plain'] }),
			).toBe('document_ai_layout');
		});

		it('forceLocalParser overrides document_ai_ocr', () => {
			expect(
				resolveExtractionMethod('application/pdf', { forceLocalParser: ['application/pdf'] }),
			).toBe('local_parser');
		});
	});

	describe('case insensitivity', () => {
		it('handles uppercase MIME types', () => {
			expect(resolveExtractionMethod('APPLICATION/PDF')).toBe('document_ai_ocr');
		});

		it('handles whitespace', () => {
			expect(resolveExtractionMethod('  text/plain  ')).toBe('local_parser');
		});
	});
});

describe('isSupportedMimeType', () => {
	it('returns true for supported types', () => {
		expect(isSupportedMimeType('application/pdf')).toBe(true);
		expect(isSupportedMimeType('text/plain')).toBe(true);
	});

	it('returns false for unsupported types', () => {
		expect(isSupportedMimeType('application/x-unknown')).toBe(false);
	});
});

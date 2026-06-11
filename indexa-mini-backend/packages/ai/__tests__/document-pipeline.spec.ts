import { describe, it, expect } from 'vitest';
import {
	runPipeline,
	type PipelineInput,
} from '../src/document-pipeline.service';

describe('runPipeline', () => {
	const baseInput: PipelineInput = {
		documentId: 'doc-1',
		documentVersionId: 'dv-1',
		extractionRunId: 'er-1',
		rawText:
			'Este es un documento de prueba que contiene suficiente texto en español ' +
			'para que tanto la normalización como el chunking funcionen correctamente. ' +
			'El pipeline debe procesar este texto limpiándolo y dividiéndolo en chunks ' +
			'semánticos con metadatos enriquecidos para su posterior indexación vectorial.',
	};

	it('completes both stages for valid input', () => {
		const result = runPipeline(baseInput);
		expect(result.normalization.status).toBe('completed');
		expect(result.chunking.status).toBe('completed');
		expect(result.completedStages).toBe(2);
		expect(result.totalStages).toBe(2);
	});

	it('returns document identifiers', () => {
		const result = runPipeline(baseInput);
		expect(result.documentId).toBe('doc-1');
		expect(result.documentVersionId).toBe('dv-1');
	});

	it('normalization cleans text and detects language', () => {
		const result = runPipeline(baseInput);
		const normData = result.normalization.data!;
		expect(normData.language).toBe('es');
		expect(normData.charsBefore).toBeGreaterThan(0);
		expect(normData.charsAfter).toBeGreaterThan(0);
		expect(normData.inputHash).toHaveLength(64);
	});

	it('chunking produces chunks from normalized text', () => {
		const result = runPipeline(baseInput);
		const chunkData = result.chunking.data!;
		expect(chunkData.chunks.length).toBeGreaterThan(0);
		expect(chunkData.chunks.length).toBeGreaterThan(0);
	});

	it('skips chunking when normalization produces empty text', () => {
		const result = runPipeline({ ...baseInput, rawText: '' });
		expect(result.normalization.status).toBe('completed');
		// Empty text normalizes to empty → chunking should still complete (0 chunks)
		expect(result.chunking.status).toBe('completed');
	});

	it('passes metadata through to chunking', () => {
		const result = runPipeline({
			...baseInput,
			metadata: {
				title: 'Test Doc',
				sourcePath: '/documents/test.pdf',
				mimeType: 'application/pdf',
				language: 'es',
			},
		});
		const chunkData = result.chunking.data!;
		if (chunkData.chunks.length > 0) {
			expect(chunkData.chunks[0].metadata).toBeDefined();
		}
	});

	it('tracks duration for each stage', () => {
		const result = runPipeline(baseInput);
		expect(result.normalization.durationMs).toBeGreaterThanOrEqual(0);
		expect(result.chunking.durationMs).toBeGreaterThanOrEqual(0);
		expect(result.totalDurationMs).toBeGreaterThanOrEqual(0);
	});

	it('uses custom chunking config when provided', () => {
		const result = runPipeline({
			...baseInput,
			rawText: 'A'.repeat(5000), // large enough to chunk
			chunkingConfig: {
				chunkSizeTarget: 100,
				overlapTarget: 10,
				strategy: 'fixed-size',
				preserveHeadings: false,
				preserveTables: false,
				chunkingRuleVersionId: 'custom-v1',
			},
		});
		expect(result.chunking.status).toBe('completed');
		// With 5000 chars and 100 target, should have many chunks
		expect(result.chunking.data!.chunks.length).toBeGreaterThan(10);
	});

	it('uses custom normalization rules version', () => {
		const result = runPipeline({
			...baseInput,
			normalizationRulesVersion: '2.0.0',
		});
		expect(result.normalization.data!.rulesVersion).toBe('2.0.0');
	});
});

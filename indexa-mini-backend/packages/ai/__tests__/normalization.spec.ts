import { describe, it, expect, vi } from 'vitest';
import {
	normalizeText,
	computeHash,
	detectLanguage,
	type NormalizationInput,
} from '../src/normalization.service';
import {
	persistNormalization,
	type NormalizationPrismaClient,
} from '../src/normalization.repository';

// ─── normalizeText ──────────────────────────────────────────────────────────────

describe('normalizeText', () => {
	const baseInput: NormalizationInput = {
		documentVersionId: 'dv-1',
		extractionRunId: 'er-1',
		rawText: 'Hello world. This is a test document with enough words.',
	};

	it('returns completed status for valid input', () => {
		const result = normalizeText(baseInput);
		expect(result.status).toBe('completed');
		expect(result.documentVersionId).toBe('dv-1');
		expect(result.extractionRunId).toBe('er-1');
	});

	it('handles empty input gracefully', () => {
		const result = normalizeText({ ...baseInput, rawText: '' });
		expect(result.status).toBe('completed');
		expect(result.cleanedText).toBe('');
		expect(result.language).toBe('unknown');
		expect(result.charsBefore).toBe(0);
		expect(result.charsAfter).toBe(0);
		expect(result.warnings).toContainEqual(
			expect.objectContaining({ code: 'EMPTY_INPUT' }),
		);
	});

	it('computes charsBefore and charsAfter', () => {
		const result = normalizeText({
			...baseInput,
			rawText: '  Hello   world  \n\n\n\n  test  ',
		});
		expect(result.charsBefore).toBe(29);
		expect(result.charsAfter).toBeLessThan(result.charsBefore);
	});

	it('normalizes excessive whitespace', () => {
		const result = normalizeText({
			...baseInput,
			rawText:
				'Line one   has   spaces\n\n\n\n\nLine two after many blanks',
		});
		expect(result.cleanedText).not.toContain('   ');
		expect(result.cleanedText).not.toMatch(/\n{3,}/);
	});

	it('removes page number headers/footers', () => {
		const text = 'Content here\nPage 1 of 5\nMore content\nPágina 2\nEnd';
		const result = normalizeText({ ...baseInput, rawText: text });
		expect(result.cleanedText).not.toMatch(/Page 1 of 5/i);
		expect(result.cleanedText).not.toMatch(/Página 2/i);
	});

	it('removes encoding artifacts (replacement chars, null bytes)', () => {
		const text = 'Hello\uFFFD world\x00 test';
		const result = normalizeText({ ...baseInput, rawText: text });
		expect(result.cleanedText).not.toContain('\uFFFD');
		expect(result.cleanedText).not.toContain('\x00');
	});

	it('removes OCR artifacts (long underscores, pipe sequences)', () => {
		const text = 'Title\n__________\nContent here\n||||||\nMore';
		const result = normalizeText({ ...baseInput, rawText: text });
		expect(result.cleanedText).not.toMatch(/_{5,}/);
		expect(result.cleanedText).not.toMatch(/\|{2,}/);
	});

	it('warns on excessive text reduction', () => {
		// Input >100 chars where cleaning removes >90%
		const text =
			'1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12\n13\n14\n15\n16\n17\n18\n19\n20\n' +
			'21\n22\n23\n24\n25\n26\n27\n28\n29\n30\n31\n32\n33\n34\n35\n36\n37\n38\n39\n40\n41\n42\n43\n44\n45\n46\n47\n48\n49\n50\n51';
		const result = normalizeText({ ...baseInput, rawText: text });
		// Standalone numbers get removed as page numbers — triggers excessive reduction
		expect(
			result.warnings.some((w) => w.code === 'EXCESSIVE_REDUCTION'),
		).toBe(true);
	});

	it('uses provided rulesVersion', () => {
		const result = normalizeText({ ...baseInput, rulesVersion: '2.0.0' });
		expect(result.rulesVersion).toBe('2.0.0');
	});

	it('defaults rulesVersion to 1.0.0', () => {
		const result = normalizeText(baseInput);
		expect(result.rulesVersion).toBe('1.0.0');
	});
});

// ─── computeHash ────────────────────────────────────────────────────────────────

describe('computeHash', () => {
	it('produces consistent SHA-256 hashes', () => {
		const hash1 = computeHash('test content');
		const hash2 = computeHash('test content');
		expect(hash1).toBe(hash2);
		expect(hash1).toHaveLength(64);
	});

	it('produces different hashes for different input', () => {
		expect(computeHash('a')).not.toBe(computeHash('b'));
	});
});

// ─── detectLanguage ─────────────────────────────────────────────────────────────

describe('detectLanguage', () => {
	it('detects Spanish text', () => {
		const text =
			'Este es un documento de prueba que contiene suficientes palabras en español para que la detección funcione correctamente con los marcadores definidos en el servicio de normalización';
		expect(detectLanguage(text)).toBe('es');
	});

	it('detects English text', () => {
		const text =
			'This is a test document that contains enough words in English for the detection to work correctly with the markers defined in the normalization service';
		expect(detectLanguage(text)).toBe('en');
	});

	it('returns unknown for short text', () => {
		expect(detectLanguage('hello')).toBe('unknown');
	});

	it('returns unknown for non-Latin text', () => {
		const text =
			'これは日本語のテストドキュメントです。十分な単語が含まれています。検出が正しく機能するように';
		expect(detectLanguage(text)).toBe('unknown');
	});
});

// ─── persistNormalization ───────────────────────────────────────────────────────

describe('persistNormalization', () => {
	function mockPrisma(
		existingRun: { normalizationRunId: string } | null = null,
	): NormalizationPrismaClient {
		return {
			normalizationRun: {
				findFirst: vi.fn().mockResolvedValue(existingRun),
				create: vi
					.fn()
					.mockResolvedValue({ normalizationRunId: 'run-new' }),
			},
			normalizedText: {
				create: vi
					.fn()
					.mockResolvedValue({ normalizedTextId: 'nt-new' }),
			},
		};
	}

	const baseResult = normalizeText({
		documentVersionId: 'dv-1',
		extractionRunId: 'er-1',
		rawText:
			'Some content that is long enough to normalize properly in our test suite.',
	});

	it('creates run and text when no existing run', async () => {
		const prisma = mockPrisma(null);
		const output = await persistNormalization(prisma, {
			result: baseResult,
		});
		expect(output.skipped).toBe(false);
		expect(output.normalizationRunId).toBe('run-new');
		expect(output.normalizedTextId).toBe('nt-new');
		expect(prisma.normalizationRun.create).toHaveBeenCalledTimes(1);
		expect(prisma.normalizedText.create).toHaveBeenCalledTimes(1);
	});

	it('skips when same inputHash already exists', async () => {
		const prisma = mockPrisma({ normalizationRunId: 'run-existing' });
		const output = await persistNormalization(prisma, {
			result: baseResult,
		});
		expect(output.skipped).toBe(true);
		expect(output.normalizationRunId).toBe('run-existing');
		expect(prisma.normalizationRun.create).not.toHaveBeenCalled();
		expect(prisma.normalizedText.create).not.toHaveBeenCalled();
	});

	it('passes storageLocation to normalizedText', async () => {
		const prisma = mockPrisma(null);
		await persistNormalization(prisma, {
			result: baseResult,
			storageLocation: 'gs://bucket/path/file.txt',
		});
		expect(prisma.normalizedText.create).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({
					storageLocation: 'gs://bucket/path/file.txt',
				}),
			}),
		);
	});
});

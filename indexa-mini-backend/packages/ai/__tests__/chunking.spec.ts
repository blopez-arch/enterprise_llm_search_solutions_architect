import { describe, it, expect } from 'vitest';
import {
	splitText,
	chunkDocument,
	computeContentHash,
	estimateTokenCount,
	type ChunkingConfig,
	type ChunkingInput,
} from '../src/chunking.service.js';

const DEFAULT_CONFIG: ChunkingConfig = {
	chunkSizeTarget: 100,
	overlapTarget: 20,
	strategy: 'fixed-size',
	preserveHeadings: true,
	preserveTables: true,
	chunkingRuleVersionId: 'test-rule-v1',
};

describe('computeContentHash', () => {
	it('returns consistent SHA-256 hex for same input', () => {
		const hash1 = computeContentHash('hello world');
		const hash2 = computeContentHash('hello world');
		expect(hash1).toBe(hash2);
		expect(hash1).toHaveLength(64);
	});

	it('returns different hash for different input', () => {
		expect(computeContentHash('a')).not.toBe(computeContentHash('b'));
	});
});

describe('estimateTokenCount', () => {
	it('approximates ~4 chars per token', () => {
		const text = 'a'.repeat(400);
		expect(estimateTokenCount(text)).toBe(100);
	});

	it('rounds up', () => {
		expect(estimateTokenCount('hello')).toBe(2);
	});
});

describe('splitText', () => {
	it('returns empty array for empty text', () => {
		expect(splitText('', DEFAULT_CONFIG)).toEqual([]);
		expect(splitText('   ', DEFAULT_CONFIG)).toEqual([]);
	});

	it('returns single chunk for text smaller than target', () => {
		const chunks = splitText('Short text.', DEFAULT_CONFIG);
		expect(chunks).toHaveLength(1);
		expect(chunks[0].ordinal).toBe(0);
		expect(chunks[0].text).toBe('Short text.');
		expect(chunks[0].readyForEmbedding).toBe(true);
	});

	it('splits long text into multiple chunks', () => {
		const text = 'word '.repeat(100); // 500 chars
		const chunks = splitText(text, DEFAULT_CONFIG);
		expect(chunks.length).toBeGreaterThan(1);
		// Ordinals are sequential
		for (let i = 0; i < chunks.length; i++) {
			expect(chunks[i].ordinal).toBe(i);
		}
	});

	it('each chunk has contentHash and tokenCount', () => {
		const text = 'Sentence one. Sentence two. Sentence three. '.repeat(10);
		const chunks = splitText(text, DEFAULT_CONFIG);
		for (const chunk of chunks) {
			expect(chunk.contentHash).toHaveLength(64);
			expect(chunk.tokenCount).toBeGreaterThan(0);
		}
	});

	it('preserves start/end offsets that cover the full text', () => {
		const text =
			'Hello world. This is a test document with enough text to chunk.';
		const config: ChunkingConfig = {
			...DEFAULT_CONFIG,
			chunkSizeTarget: 30,
			overlapTarget: 5,
		};
		const chunks = splitText(text, config);
		// First chunk starts at 0
		expect(chunks[0].startOffset).toBe(0);
		// Last chunk ends at text length
		expect(chunks[chunks.length - 1].endOffset).toBe(text.length);
	});

	it('detects heading in first line of chunk', () => {
		const text =
			'# Main Heading\n\nSome content here that is long enough to be meaningful for chunking purposes.';
		const chunks = splitText(text, {
			...DEFAULT_CONFIG,
			chunkSizeTarget: 200,
		});
		expect(chunks[0].heading).toBe('Main Heading');
	});
});

describe('chunkDocument', () => {
	const baseInput: ChunkingInput = {
		normalizedTextId: 'nt-001',
		documentId: 'doc-001',
		documentVersionId: 'dv-001',
		text: 'Sample text for chunking. '.repeat(20),
	};

	it('returns result with chunks for valid input', () => {
		const result = chunkDocument(baseInput, DEFAULT_CONFIG);
		expect(result.documentId).toBe('doc-001');
		expect(result.chunkingRuleVersionId).toBe('test-rule-v1');
		expect(result.chunks.length).toBeGreaterThan(0);
		expect(result.errors).toHaveLength(0);
		expect(result.durationMs).toBeGreaterThanOrEqual(0);
	});

	it('returns error for empty text', () => {
		const result = chunkDocument(
			{ ...baseInput, text: '' },
			DEFAULT_CONFIG,
		);
		expect(result.chunks).toHaveLength(0);
		expect(result.errors).toHaveLength(1);
		expect(result.errors[0]).toContain('Empty');
	});

	it('enriches metadata when provided', () => {
		const input: ChunkingInput = {
			...baseInput,
			metadata: {
				rfc: 'XAXX010101000',
				clientName: 'Acme Corp',
				year: 2025,
				period: 'Q1',
				documentType: 'factura',
			},
		};
		const result = chunkDocument(input, DEFAULT_CONFIG);
		expect(result.chunks[0].metadata).toEqual({
			rfc: 'XAXX010101000',
			clientName: 'Acme Corp',
			year: 2025,
			period: 'Q1',
			documentType: 'factura',
		});
	});

	it('idempotency: same input produces same contentHash per chunk', () => {
		const r1 = chunkDocument(baseInput, DEFAULT_CONFIG);
		const r2 = chunkDocument(baseInput, DEFAULT_CONFIG);
		expect(r1.chunks.length).toBe(r2.chunks.length);
		for (let i = 0; i < r1.chunks.length; i++) {
			expect(r1.chunks[i].contentHash).toBe(r2.chunks[i].contentHash);
		}
	});
});

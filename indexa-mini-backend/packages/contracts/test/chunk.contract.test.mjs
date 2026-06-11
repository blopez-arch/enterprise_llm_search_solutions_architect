import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateChunkRecord } from './helpers/validators.mjs';
import {
	validChunkReadyForEmbedding,
	validChunkWithEmbedding,
	validChunkMinimal,
} from './fixtures/valid/chunk.fixture.mjs';
import {
	invalidChunkNoDocumentId,
	invalidChunkNegativeIndex,
	invalidChunkEmptyContent,
	invalidChunkNoHash,
	invalidChunkBadLocation,
} from './fixtures/invalid/chunk.invalid.mjs';

const contracts = await import('../dist/index.js');

describe('Chunk contract tests', () => {
	describe('valid payloads', () => {
		it('accepts a chunk ready for embedding', () => {
			const result = validateChunkRecord(validChunkReadyForEmbedding, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a chunk with embedding ref', () => {
			const result = validateChunkRecord(validChunkWithEmbedding, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a minimal valid chunk', () => {
			const result = validateChunkRecord(validChunkMinimal, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('chunk ready for embedding has null embeddingRef', () => {
			assert.equal(validChunkReadyForEmbedding.embeddingRef, null);
		});

		it('chunk with embedding has valid model reference', () => {
			assert.ok(validChunkWithEmbedding.embeddingRef);
			assert.equal(typeof validChunkWithEmbedding.embeddingRef.model, 'string');
			assert.ok(validChunkWithEmbedding.embeddingRef.dimensions > 0);
			assert.equal(validChunkWithEmbedding.embeddingRef.isStale, false);
		});

		it('chunk location has valid offset range', () => {
			const loc = validChunkReadyForEmbedding.location;
			assert.ok(loc.endOffset >= loc.startOffset);
		});
	});

	describe('invalid payloads', () => {
		it('rejects chunk without documentId', () => {
			const result = validateChunkRecord(invalidChunkNoDocumentId.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('documentId')));
		});

		it('rejects chunk with negative chunkIndex', () => {
			const result = validateChunkRecord(invalidChunkNegativeIndex.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('chunkIndex')));
		});

		it('rejects chunk with empty content', () => {
			const result = validateChunkRecord(invalidChunkEmptyContent.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('content')));
		});

		it('rejects chunk without contentHash', () => {
			const result = validateChunkRecord(invalidChunkNoHash.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('contentHash')));
		});

		it('rejects chunk with endOffset < startOffset', () => {
			const result = validateChunkRecord(invalidChunkBadLocation.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('location')));
		});
	});
});

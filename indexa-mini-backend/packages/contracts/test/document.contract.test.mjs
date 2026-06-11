import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateDocumentRecord } from './helpers/validators.mjs';
import {
	validDocumentDiscovered,
	validDocumentSkipped,
	validDocumentIndexed,
} from './fixtures/valid/document.fixture.mjs';
import {
	invalidDocumentNoSourceId,
	invalidDocumentBadStatus,
	invalidDocumentNoId,
	invalidDocumentBadChecksum,
} from './fixtures/invalid/document.invalid.mjs';

const contracts = await import('../dist/index.js');

describe('Document contract tests', () => {
	describe('valid payloads', () => {
		it('accepts a discovered document', () => {
			const result = validateDocumentRecord(validDocumentDiscovered, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a skipped (unsupported type) document', () => {
			const result = validateDocumentRecord(validDocumentSkipped, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a fully indexed document', () => {
			const result = validateDocumentRecord(validDocumentIndexed, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('discovered document has DISCOVERED status', () => {
			assert.equal(validDocumentDiscovered.processingStatus, 'DISCOVERED');
			assert.ok(contracts.DOCUMENT_PROCESSING_STATUSES.includes(validDocumentDiscovered.processingStatus));
		});

		it('skipped document has SKIPPED_UNSUPPORTED_TYPE status', () => {
			assert.equal(validDocumentSkipped.processingStatus, 'SKIPPED_UNSUPPORTED_TYPE');
			assert.ok(contracts.DOCUMENT_PROCESSING_STATUSES.includes(validDocumentSkipped.processingStatus));
		});

		it('indexed document has version history', () => {
			assert.ok(validDocumentIndexed.versions.length > 0);
			assert.equal(validDocumentIndexed.versions[0].version, 1);
			assert.ok(validDocumentIndexed.lastIndexedAt);
		});
	});

	describe('invalid payloads', () => {
		it('rejects document without source.driveFileId', () => {
			const result = validateDocumentRecord(invalidDocumentNoSourceId.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('driveFileId')), `Expected driveFileId error, got: ${result.errors}`);
		});

		it('rejects document with invalid processingStatus', () => {
			const result = validateDocumentRecord(invalidDocumentBadStatus.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('processingStatus')));
		});

		it('rejects document without id', () => {
			const result = validateDocumentRecord(invalidDocumentNoId.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('id is required')));
		});

		it('rejects document with invalid checksumAlgorithm', () => {
			const result = validateDocumentRecord(invalidDocumentBadChecksum.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('checksumAlgorithm')));
		});
	});
});

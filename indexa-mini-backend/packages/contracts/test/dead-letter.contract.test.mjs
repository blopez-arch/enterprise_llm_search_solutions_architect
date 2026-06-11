import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateDeadLetterRecord } from './helpers/validators.mjs';
import {
	validDeadLetterExtraction,
	validDeadLetterEmbedding,
	validDeadLetterMinimal,
} from './fixtures/valid/dead-letter.fixture.mjs';
import {
	invalidDeadLetterNoCorrelation,
	invalidDeadLetterBadEntityType,
	invalidDeadLetterBadSeverity,
	invalidDeadLetterBadStage,
} from './fixtures/invalid/dead-letter.invalid.mjs';

const contracts = await import('../dist/index.js');

describe('Dead-letter contract tests', () => {
	describe('valid payloads', () => {
		it('accepts a Document AI extraction dead-letter', () => {
			const result = validateDeadLetterRecord(validDeadLetterExtraction, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts an embedding quota dead-letter', () => {
			const result = validateDeadLetterRecord(validDeadLetterEmbedding, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a minimal dead-letter record', () => {
			const result = validateDeadLetterRecord(validDeadLetterMinimal, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('extraction dead-letter references correct pipeline stage', () => {
			assert.equal(validDeadLetterExtraction.pipelineStage, 'extraction');
			assert.equal(validDeadLetterExtraction.integration, 'document_ai');
		});

		it('dead-letter severity values are valid', () => {
			const fixtures = [validDeadLetterExtraction, validDeadLetterEmbedding, validDeadLetterMinimal];
			for (const f of fixtures) {
				assert.ok(contracts.DEAD_LETTER_SEVERITIES.includes(f.severity), `${f.severity} not valid`);
			}
		});

		it('dead-letter nextAction values are valid', () => {
			const fixtures = [validDeadLetterExtraction, validDeadLetterEmbedding, validDeadLetterMinimal];
			for (const f of fixtures) {
				assert.ok(contracts.DEAD_LETTER_NEXT_ACTIONS.includes(f.nextAction), `${f.nextAction} not valid`);
			}
		});

		it('dead-letter entity types are valid', () => {
			const fixtures = [validDeadLetterExtraction, validDeadLetterEmbedding, validDeadLetterMinimal];
			for (const f of fixtures) {
				assert.ok(contracts.DEAD_LETTER_ENTITY_TYPES.includes(f.entityType), `${f.entityType} not valid`);
			}
		});

		it('lastSeenAt is >= firstSeenAt', () => {
			const fixtures = [validDeadLetterExtraction, validDeadLetterEmbedding, validDeadLetterMinimal];
			for (const f of fixtures) {
				assert.ok(new Date(f.lastSeenAt) >= new Date(f.firstSeenAt));
			}
		});
	});

	describe('invalid payloads', () => {
		it('rejects dead-letter without correlationId', () => {
			const result = validateDeadLetterRecord(invalidDeadLetterNoCorrelation.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('correlationId')));
		});

		it('rejects dead-letter with invalid entityType', () => {
			const result = validateDeadLetterRecord(invalidDeadLetterBadEntityType.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('entityType')));
		});

		it('rejects dead-letter with invalid severity', () => {
			const result = validateDeadLetterRecord(invalidDeadLetterBadSeverity.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('severity')));
		});

		it('rejects dead-letter with invalid pipelineStage', () => {
			const result = validateDeadLetterRecord(invalidDeadLetterBadStage.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('pipelineStage')));
		});
	});
});

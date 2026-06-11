import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validatePipelineJobRun } from './helpers/validators.mjs';
import {
	validPipelineJobSuccess,
	validPipelineJobDeadLettered,
	validStageTransition,
	validChunkStageTransition,
} from './fixtures/valid/pipeline.fixture.mjs';
import {
	invalidPipelineJobBadStatus,
	invalidPipelineJobBadType,
	invalidPipelineJobNoCorrelation,
	invalidStageTransitionBadStatuses,
} from './fixtures/invalid/pipeline.invalid.mjs';

const contracts = await import('../dist/index.js');

describe('Pipeline contract tests', () => {
	describe('valid payloads', () => {
		it('accepts a successful pipeline job', () => {
			const result = validatePipelineJobRun(validPipelineJobSuccess, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a dead-lettered pipeline job', () => {
			const result = validatePipelineJobRun(validPipelineJobDeadLettered, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('successful job has correct counters', () => {
			const c = validPipelineJobSuccess.counters;
			assert.equal(c.total, c.processed + c.failed + c.skipped);
			assert.ok(c.processed > 0);
		});

		it('dead-lettered job reached max attempts', () => {
			assert.equal(validPipelineJobDeadLettered.attemptNumber, validPipelineJobDeadLettered.maxAttempts);
			assert.equal(validPipelineJobDeadLettered.status, 'DEAD_LETTERED');
		});

		it('stage transition has valid fromStatus and toStatus', () => {
			assert.ok(contracts.DOCUMENT_PROCESSING_STATUSES.includes(validStageTransition.fromStatus));
			assert.ok(contracts.DOCUMENT_PROCESSING_STATUSES.includes(validStageTransition.toStatus));
		});

		it('chunk-level stage transition includes chunkId', () => {
			assert.ok(validChunkStageTransition.chunkId);
			assert.ok(validChunkStageTransition.documentId);
		});

		it('all job types are valid', () => {
			assert.ok(contracts.PIPELINE_JOB_TYPES.includes(validPipelineJobSuccess.jobType));
			assert.ok(contracts.PIPELINE_JOB_TYPES.includes(validPipelineJobDeadLettered.jobType));
		});

		it('all integration sources are valid', () => {
			assert.ok(contracts.INTEGRATION_SOURCES.includes(validPipelineJobSuccess.integration));
			assert.ok(contracts.INTEGRATION_SOURCES.includes(validPipelineJobDeadLettered.integration));
		});
	});

	describe('invalid payloads', () => {
		it('rejects job with invalid status', () => {
			const result = validatePipelineJobRun(invalidPipelineJobBadStatus.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('status')));
		});

		it('rejects job with invalid jobType', () => {
			const result = validatePipelineJobRun(invalidPipelineJobBadType.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('jobType')));
		});

		it('rejects job without correlationId', () => {
			const result = validatePipelineJobRun(invalidPipelineJobNoCorrelation.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('correlationId')));
		});

		it('stage transition with invalid statuses is detectable', () => {
			const payload = invalidStageTransitionBadStatuses.payload;
			assert.ok(!contracts.DOCUMENT_PROCESSING_STATUSES.includes(payload.fromStatus));
			assert.ok(!contracts.DOCUMENT_PROCESSING_STATUSES.includes(payload.toStatus));
		});
	});
});

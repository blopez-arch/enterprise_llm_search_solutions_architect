import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateErrorResponse } from './helpers/validators.mjs';
import {
	validErrorValidation,
	validErrorSearchTimeout,
	validErrorInternal,
	validErrorRateLimited,
} from './fixtures/valid/error.fixture.mjs';
import {
	invalidErrorNoTraceId,
	invalidErrorNoCorrelationId,
	invalidErrorBadCode,
	invalidErrorBadSeverity,
	invalidErrorNoTimestamp,
} from './fixtures/invalid/error.invalid.mjs';

const contracts = await import('../dist/index.js');

describe('Error contract tests', () => {
	describe('valid payloads', () => {
		it('accepts a validation error response', () => {
			const result = validateErrorResponse(validErrorValidation, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a search timeout error', () => {
			const result = validateErrorResponse(validErrorSearchTimeout, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts an internal error', () => {
			const result = validateErrorResponse(validErrorInternal, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a rate-limited error', () => {
			const result = validateErrorResponse(validErrorRateLimited, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('validation error includes field details', () => {
			assert.ok(validErrorValidation.validationErrors.length > 0);
			for (const err of validErrorValidation.validationErrors) {
				assert.ok(err.field);
				assert.ok(err.message);
			}
		});

		it('timeout error includes retryAfterSeconds', () => {
			assert.ok(typeof validErrorSearchTimeout.retryAfterSeconds === 'number');
			assert.ok(validErrorSearchTimeout.retryAfterSeconds > 0);
		});

		it('all error codes are valid', () => {
			const fixtures = [validErrorValidation, validErrorSearchTimeout, validErrorInternal, validErrorRateLimited];
			for (const f of fixtures) {
				assert.ok(contracts.ERROR_CODES.includes(f.errorCode), `${f.errorCode} not in ERROR_CODES`);
			}
		});

		it('all severities are valid', () => {
			const fixtures = [validErrorValidation, validErrorSearchTimeout, validErrorInternal, validErrorRateLimited];
			for (const f of fixtures) {
				assert.ok(contracts.ERROR_SEVERITIES.includes(f.severity), `${f.severity} not in ERROR_SEVERITIES`);
			}
		});
	});

	describe('invalid payloads', () => {
		it('rejects error without traceId', () => {
			const result = validateErrorResponse(invalidErrorNoTraceId.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('traceId')));
		});

		it('rejects error without correlationId', () => {
			const result = validateErrorResponse(invalidErrorNoCorrelationId.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('correlationId')));
		});

		it('rejects error with invalid errorCode', () => {
			const result = validateErrorResponse(invalidErrorBadCode.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('errorCode')));
		});

		it('rejects error with invalid severity', () => {
			const result = validateErrorResponse(invalidErrorBadSeverity.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('severity')));
		});

		it('rejects error without timestamp', () => {
			const result = validateErrorResponse(invalidErrorNoTimestamp.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('timestamp')));
		});
	});
});

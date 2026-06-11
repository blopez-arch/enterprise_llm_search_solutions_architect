import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateHealthResponse, validateReadinessResponse } from './helpers/validators.mjs';
import {
	validHealthResponse,
	validReadinessReady,
	validReadinessDegraded,
	validReadinessNotReady,
} from './fixtures/valid/health.fixture.mjs';
import {
	invalidHealthNoTimestamp,
	invalidHealthBadStatus,
	invalidReadinessNoReady,
	invalidReadinessBadDependency,
	invalidReadinessBadHealth,
} from './fixtures/invalid/health.invalid.mjs';

const contracts = await import('../dist/index.js');

describe('Health contract tests', () => {
	describe('valid health payloads', () => {
		it('accepts a healthy response', () => {
			const result = validateHealthResponse(validHealthResponse);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('health response has required fields', () => {
			assert.equal(validHealthResponse.status, 'ok');
			assert.ok(validHealthResponse.version);
			assert.ok(validHealthResponse.timestamp);
			assert.ok(validHealthResponse.uptimeSeconds > 0);
		});
	});

	describe('valid readiness payloads', () => {
		it('accepts a fully ready response', () => {
			const result = validateReadinessResponse(validReadinessReady, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a degraded readiness response', () => {
			const result = validateReadinessResponse(validReadinessDegraded, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a not-ready response', () => {
			const result = validateReadinessResponse(validReadinessNotReady, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('degraded response has at least one degraded dependency', () => {
			const degraded = validReadinessDegraded.dependencies.filter(d => d.status === 'degraded');
			assert.ok(degraded.length > 0);
		});

		it('not-ready response has ready=false', () => {
			assert.equal(validReadinessNotReady.ready, false);
			assert.equal(validReadinessNotReady.status, 'not_ready');
		});

		it('all dependency names are valid', () => {
			for (const dep of validReadinessReady.dependencies) {
				assert.ok(contracts.DEPENDENCY_NAMES.includes(dep.name), `${dep.name} not valid`);
			}
		});

		it('all dependency health states are valid', () => {
			const allDeps = [
				...validReadinessReady.dependencies,
				...validReadinessDegraded.dependencies,
				...validReadinessNotReady.dependencies,
			];
			for (const dep of allDeps) {
				assert.ok(contracts.DEPENDENCY_HEALTH_STATES.includes(dep.status), `${dep.status} not valid`);
			}
		});
	});

	describe('invalid payloads', () => {
		it('rejects health without timestamp', () => {
			const result = validateHealthResponse(invalidHealthNoTimestamp.payload);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('timestamp')));
		});

		it('rejects health with invalid status', () => {
			const result = validateHealthResponse(invalidHealthBadStatus.payload);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('status')));
		});

		it('rejects readiness without ready field', () => {
			const result = validateReadinessResponse(invalidReadinessNoReady.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('ready')));
		});

		it('rejects readiness with invalid dependency name', () => {
			const result = validateReadinessResponse(invalidReadinessBadDependency.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('dependency name')));
		});

		it('rejects readiness with invalid dependency health state', () => {
			const result = validateReadinessResponse(invalidReadinessBadHealth.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('dependency status')));
		});
	});
});

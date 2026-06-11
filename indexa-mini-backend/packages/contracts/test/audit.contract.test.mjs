import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const contracts = await import('../dist/index.js');

describe('Audit contract tests', () => {
	describe('exported constants', () => {
		it('exports AUDIT_EVENT_NAMES with 18 event names', () => {
			assert.ok(Array.isArray(contracts.AUDIT_EVENT_NAMES));
			assert.strictEqual(contracts.AUDIT_EVENT_NAMES.length, 18);
		});

		it('exports AUDIT_ACTIONS with 10 actions', () => {
			assert.ok(Array.isArray(contracts.AUDIT_ACTIONS));
			assert.strictEqual(contracts.AUDIT_ACTIONS.length, 10);
		});

		it('all pipeline event names start with pipeline.', () => {
			const pipelineEvents = contracts.AUDIT_EVENT_NAMES.filter(n => n.startsWith('pipeline.'));
			assert.strictEqual(pipelineEvents.length, 12);
		});

		it('all search event names start with search.', () => {
			const searchEvents = contracts.AUDIT_EVENT_NAMES.filter(n => n.startsWith('search.'));
			assert.strictEqual(searchEvents.length, 3);
		});

		it('all admin event names start with admin.', () => {
			const adminEvents = contracts.AUDIT_EVENT_NAMES.filter(n => n.startsWith('admin.'));
			assert.strictEqual(adminEvents.length, 3);
		});

		it('exports TELEMETRY_METRIC_NAMES', () => {
			assert.ok(Array.isArray(contracts.TELEMETRY_METRIC_NAMES));
			assert.ok(contracts.TELEMETRY_METRIC_NAMES.length > 0);
		});

		it('FEEDBACK_SIGNALS has 3 values', () => {
			assert.ok(Array.isArray(contracts.FEEDBACK_SIGNALS));
			assert.strictEqual(contracts.FEEDBACK_SIGNALS.length, 3);
			assert.ok(contracts.FEEDBACK_SIGNALS.includes('useful'));
			assert.ok(contracts.FEEDBACK_SIGNALS.includes('not_useful'));
			assert.ok(contracts.FEEDBACK_SIGNALS.includes('partially_useful'));
		});
	});

	describe('pipeline audit event validation', () => {
		it('accepts a valid pipeline.job.started event', () => {
			const event = {
				eventName: 'pipeline.job.started',
				traceId: 'trace_pipeline_001',
				correlationId: 'corr_001',
				tenantId: 'tenant_main',
				timestamp: '2025-11-15T08:00:00.000Z',
				actor: { type: 'job', id: 'worker-001' },
				jobRunId: 'job_001',
				jobType: 'discovery',
				jobStatus: 'RUNNING',
				integration: 'google_drive',
			};

			assert.ok(contracts.AUDIT_EVENT_NAMES.includes(event.eventName));
			assert.ok(contracts.PIPELINE_JOB_TYPES.includes(event.jobType));
			assert.ok(contracts.PIPELINE_JOB_STATUSES.includes(event.jobStatus));
			assert.ok(contracts.INTEGRATION_SOURCES.includes(event.integration));
		});

		it('rejects an invented event name', () => {
			const invalidName = 'pipeline.job.invented';
			assert.ok(!contracts.AUDIT_EVENT_NAMES.includes(invalidName));
		});

		it('rejects an invalid audit action', () => {
			const invalidAction = 'destroy';
			assert.ok(!contracts.AUDIT_ACTIONS.includes(invalidAction));
		});
	});

	describe('search audit event validation', () => {
		it('accepts a valid search.query.executed event', () => {
			const event = {
				eventName: 'search.query.executed',
				traceId: 'trace_search_001',
				correlationId: 'corr_search_001',
				tenantId: 'tenant_main',
				timestamp: '2025-11-15T10:00:00.000Z',
				actor: { type: 'user', id: 'user_001', role: 'contabilidad_fiscal' },
				searchMode: 'hybrid',
				querySanitized: 'facturas noviembre ***',
				resultsReturned: 5,
				totalHits: 12,
				latencyMs: 245,
				fromCache: false,
				zeroResults: false,
			};

			assert.ok(contracts.AUDIT_EVENT_NAMES.includes(event.eventName));
			assert.ok(contracts.SEARCH_MODES.includes(event.searchMode));
			assert.strictEqual(typeof event.latencyMs, 'number');
			assert.strictEqual(typeof event.zeroResults, 'boolean');
		});
	});
});

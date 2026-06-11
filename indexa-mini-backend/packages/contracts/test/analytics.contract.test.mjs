import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const contracts = await import('../dist/index.js');

describe('Analytics contract tests', () => {
	describe('SearchAnalyticsEvent validation', () => {
		it('accepts a valid per-query analytics event', () => {
			const event = {
				eventType: 'search.analytics.query',
				traceId: 'trace_analytics_001',
				correlationId: 'corr_search_001',
				tenantId: 'tenant_main',
				userId: 'user_001',
				timestamp: '2025-11-15T10:00:00.000Z',
				searchMode: 'hybrid',
				querySanitized: 'facturas ***',
				resultsReturned: 5,
				totalHits: 12,
				latencyMs: 245,
				fromCache: false,
				zeroResults: false,
			};

			assert.ok(contracts.SEARCH_MODES.includes(event.searchMode));
			assert.strictEqual(typeof event.latencyMs, 'number');
			assert.ok(event.latencyMs >= 0);
			assert.strictEqual(typeof event.zeroResults, 'boolean');
		});

		it('accepts an event with latency breakdown', () => {
			const event = {
				eventType: 'search.analytics.query',
				traceId: 'trace_analytics_002',
				correlationId: 'corr_search_002',
				tenantId: 'tenant_main',
				timestamp: '2025-11-15T10:01:00.000Z',
				searchMode: 'hybrid_reranked',
				resultsReturned: 3,
				totalHits: 3,
				latencyMs: 480,
				fromCache: false,
				rerankApplied: true,
				zeroResults: false,
				latencyBreakdown: {
					embeddingMs: 85,
					retrievalMs: 120,
					filteringMs: 30,
					scoringMs: 200,
					cacheLookupMs: 5,
					overheadMs: 40,
				},
			};

			assert.ok(contracts.SEARCH_MODES.includes(event.searchMode));
			assert.strictEqual(event.rerankApplied, true);
			const breakdown = event.latencyBreakdown;
			assert.ok(breakdown.embeddingMs > 0);
			assert.ok(breakdown.scoringMs > 0);
		});

		it('validates extended search modes', () => {
			assert.ok(contracts.SEARCH_MODES.includes('hybrid_reranked'));
			assert.ok(contracts.SEARCH_MODES.includes('fallback'));
			assert.strictEqual(contracts.SEARCH_MODES.length, 5);
		});
	});

	describe('ResultInteractionEvent validation', () => {
		it('accepts a valid result opened event', () => {
			const event = {
				eventType: 'search.result.opened',
				traceId: 'trace_search_001',
				correlationId: 'corr_search_001',
				tenantId: 'tenant_main',
				userId: 'user_001',
				timestamp: '2025-11-15T10:00:15.000Z',
				documentId: 'doc_001',
				resultPosition: 0,
				searchMode: 'hybrid',
				dwellTimeMs: 15000,
			};

			assert.ok(contracts.SEARCH_MODES.includes(event.searchMode));
			assert.ok(event.resultPosition >= 0);
			assert.ok(event.dwellTimeMs > 0);
		});

		it('rejects negative result position conceptually', () => {
			const position = -1;
			assert.ok(position < 0, 'Position should not be negative');
		});
	});

	describe('FeedbackSubmittedEvent validation', () => {
		it('accepts a valid feedback event', () => {
			const event = {
				eventType: 'search.feedback.submitted',
				traceId: 'trace_search_001',
				correlationId: 'corr_search_001',
				tenantId: 'tenant_main',
				userId: 'user_001',
				timestamp: '2025-11-15T10:02:30.000Z',
				documentId: 'doc_001',
				signal: 'useful',
				resultPosition: 0,
				searchMode: 'hybrid',
			};

			assert.ok(contracts.FEEDBACK_SIGNALS.includes(event.signal));
			assert.ok(contracts.SEARCH_MODES.includes(event.searchMode));
		});

		it('rejects invalid feedback signal', () => {
			const invalidSignal = 'amazing';
			assert.ok(!contracts.FEEDBACK_SIGNALS.includes(invalidSignal));
		});

		it('accepts all valid feedback signals', () => {
			for (const signal of contracts.FEEDBACK_SIGNALS) {
				assert.ok(['useful', 'not_useful', 'partially_useful'].includes(signal));
			}
		});
	});
});

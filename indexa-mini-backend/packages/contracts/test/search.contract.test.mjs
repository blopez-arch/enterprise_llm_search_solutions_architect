import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateSearchRequest, validateSearchResponse } from './helpers/validators.mjs';
import {
	validSearchRequest,
	validSearchRequestMinimal,
	validSearchResponse,
	validSearchResponseEmpty,
} from './fixtures/valid/search.fixture.mjs';
import {
	invalidSearchTopKTooHigh,
	invalidSearchTopKTooLow,
	invalidSearchEmptyQuery,
	invalidSearchQueryTooLong,
	invalidSearchBadMode,
	invalidSearchResponseNoTrace,
	invalidSearchResponseBadLatency,
} from './fixtures/invalid/search.invalid.mjs';

const contracts = await import('../dist/index.js');

describe('Search contract tests', () => {
	describe('valid request payloads', () => {
		it('accepts a full search request with fiscal filters', () => {
			const result = validateSearchRequest(validSearchRequest, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts a minimal search request (query only)', () => {
			const result = validateSearchRequest(validSearchRequestMinimal, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('search request has valid searchMode', () => {
			assert.ok(contracts.SEARCH_MODES.includes(validSearchRequest.searchMode));
		});

		it('search request topK is within bounds', () => {
			assert.ok(validSearchRequest.topK >= 1 && validSearchRequest.topK <= 100);
		});
	});

	describe('valid response payloads', () => {
		it('accepts a search response with hits', () => {
			const result = validateSearchResponse(validSearchResponse, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('accepts an empty search response', () => {
			const result = validateSearchResponse(validSearchResponseEmpty, contracts);
			assert.ok(result.valid, `Unexpected errors: ${result.errors.join(', ')}`);
		});

		it('response hits have score breakdown with finalScore', () => {
			for (const hit of validSearchResponse.hits) {
				assert.ok(typeof hit.score.finalScore === 'number');
				assert.ok(hit.score.finalScore >= 0 && hit.score.finalScore <= 1);
			}
		});

		it('response has valid searchMode', () => {
			assert.ok(contracts.SEARCH_MODES.includes(validSearchResponse.searchMode));
		});

		it('response latencyMs is non-negative', () => {
			assert.ok(validSearchResponse.latencyMs >= 0);
			assert.ok(validSearchResponseEmpty.latencyMs >= 0);
		});
	});

	describe('invalid payloads', () => {
		it('rejects search with topK > 100', () => {
			const result = validateSearchRequest(invalidSearchTopKTooHigh.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('topK')));
		});

		it('rejects search with topK < 1', () => {
			const result = validateSearchRequest(invalidSearchTopKTooLow.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('topK')));
		});

		it('rejects search with empty query', () => {
			const result = validateSearchRequest(invalidSearchEmptyQuery.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('query')));
		});

		it('rejects search with query > 500 chars', () => {
			const result = validateSearchRequest(invalidSearchQueryTooLong.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('query')));
		});

		it('rejects search with invalid searchMode', () => {
			const result = validateSearchRequest(invalidSearchBadMode.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('searchMode')));
		});

		it('rejects response without traceId', () => {
			const result = validateSearchResponse(invalidSearchResponseNoTrace.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('traceId')));
		});

		it('rejects response with negative latencyMs', () => {
			const result = validateSearchResponse(invalidSearchResponseBadLatency.payload, contracts);
			assert.ok(!result.valid);
			assert.ok(result.errors.some(e => e.includes('latencyMs')));
		});
	});
});

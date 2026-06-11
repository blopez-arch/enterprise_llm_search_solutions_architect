import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
	SessionService,
	DEFAULT_SESSION_TTL_MS,
} from '../src/services/session.service.ts';

describe('SessionService', () => {
	let service: SessionService;

	beforeEach(() => {
		service = new SessionService();
	});

	describe('createSession', () => {
		it('generates a unique session ID', () => {
			const s1 = service.createSession();
			const s2 = service.createSession();
			assert.notEqual(s1.sessionId, s2.sessionId);
		});

		it('generates a 64-char hex session ID', () => {
			const session = service.createSession();
			assert.equal(session.sessionId.length, 64);
			assert.match(session.sessionId, /^[0-9a-f]+$/);
		});

		it('generates a SHA-256 hash different from the ID', () => {
			const session = service.createSession();
			assert.notEqual(session.sessionId, session.sessionHash);
			assert.equal(session.sessionHash.length, 64);
		});

		it('sets expiration 14 days in the future by default', () => {
			const before = Date.now();
			const session = service.createSession();
			const after = Date.now();

			const expectedMin = before + DEFAULT_SESSION_TTL_MS;
			const expectedMax = after + DEFAULT_SESSION_TTL_MS;

			assert.ok(session.expiresAt.getTime() >= expectedMin);
			assert.ok(session.expiresAt.getTime() <= expectedMax);
		});
	});

	describe('hashSessionId', () => {
		it('produces deterministic hashes', () => {
			const hash1 = service.hashSessionId('test-session-id');
			const hash2 = service.hashSessionId('test-session-id');
			assert.equal(hash1, hash2);
		});

		it('produces different hashes for different IDs', () => {
			const hash1 = service.hashSessionId('session-1');
			const hash2 = service.hashSessionId('session-2');
			assert.notEqual(hash1, hash2);
		});
	});

	describe('isExpired', () => {
		it('returns true for past dates', () => {
			const pastDate = new Date(Date.now() - 1000);
			assert.equal(service.isExpired(pastDate), true);
		});

		it('returns false for future dates', () => {
			const futureDate = new Date(Date.now() + 60000);
			assert.equal(service.isExpired(futureDate), false);
		});

		it('returns true for null', () => {
			assert.equal(service.isExpired(null), true);
		});

		it('returns true for undefined', () => {
			assert.equal(service.isExpired(undefined), true);
		});
	});

	describe('custom TTL', () => {
		it('uses custom TTL for expiration', () => {
			const oneHourMs = 60 * 60 * 1000;
			const customService = new SessionService(oneHourMs);
			const before = Date.now();
			const session = customService.createSession();

			const expectedMin = before + oneHourMs;
			assert.ok(session.expiresAt.getTime() >= expectedMin - 100);
			assert.ok(session.expiresAt.getTime() <= expectedMin + 1000);
		});
	});
});

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DomainAllowlist } from '../src/config/domain-allowlist.ts';

describe('DomainAllowlist', () => {
	describe('with configured domains', () => {
		let allowlist: DomainAllowlist;

		beforeEach(() => {
			allowlist = new DomainAllowlist(['firma.com', 'partner.org']);
		});

		it('allows a configured domain', () => {
			assert.equal(allowlist.isAllowed('firma.com'), true);
		});

		it('allows case-insensitive match', () => {
			assert.equal(allowlist.isAllowed('FIRMA.COM'), true);
		});

		it('allows second configured domain', () => {
			assert.equal(allowlist.isAllowed('partner.org'), true);
		});

		it('rejects an unconfigured domain', () => {
			assert.equal(allowlist.isAllowed('evil.com'), false);
		});

		it('rejects undefined hosted domain', () => {
			assert.equal(allowlist.isAllowed(undefined), false);
		});

		it('rejects null hosted domain', () => {
			assert.equal(allowlist.isAllowed(null), false);
		});

		it('rejects empty string hosted domain', () => {
			assert.equal(allowlist.isAllowed(''), false);
		});

		it('reports as configured', () => {
			assert.equal(allowlist.isConfigured, true);
		});
	});

	describe('with empty allowlist (fail-closed)', () => {
		let allowlist: DomainAllowlist;

		beforeEach(() => {
			allowlist = new DomainAllowlist([]);
		});

		it('rejects any domain when allowlist is empty', () => {
			assert.equal(allowlist.isAllowed('firma.com'), false);
		});

		it('reports as not configured', () => {
			assert.equal(allowlist.isConfigured, false);
		});
	});

	describe('with undefined allowlist (fail-closed)', () => {
		it('rejects all domains when no allowlist provided', () => {
			const allowlist = new DomainAllowlist(undefined);
			assert.equal(allowlist.isAllowed('firma.com'), false);
			assert.equal(allowlist.isConfigured, false);
		});
	});

	describe('with whitespace-only domains', () => {
		it('ignores whitespace-only entries', () => {
			const allowlist = new DomainAllowlist(['  ', '', 'firma.com']);
			assert.equal(allowlist.isAllowed('firma.com'), true);
			assert.equal(allowlist.isConfigured, true);
		});
	});
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { UnauthorizedException } from '@nestjs/common';
import { DevTokenStrategy } from '../src/strategies/dev-token.strategy';

describe('DevTokenStrategy', () => {
	const strategy = new DevTokenStrategy();

	it('should parse valid dev token', async () => {
		const user = await strategy.validate(
			'dev:user-1:admin@firma.com:direccion,it_ops',
		);
		assert.equal(user.sub, 'user-1');
		assert.equal(user.email, 'admin@firma.com');
		assert.deepEqual(user.roles, ['direccion', 'it_ops']);
		assert.equal(user.displayName, 'admin');
	});

	it('should reject token without dev: prefix', async () => {
		await assert.rejects(
			() => strategy.validate('bearer:some-token'),
			UnauthorizedException,
		);
	});

	it('should reject token with insufficient parts', async () => {
		await assert.rejects(
			() => strategy.validate('dev:user-1:email'),
			UnauthorizedException,
		);
	});

	it('should reject token with no valid roles', async () => {
		await assert.rejects(
			() => strategy.validate('dev:user-1:email@x.com:invalid_role'),
			UnauthorizedException,
		);
	});

	it('should filter out invalid roles and keep valid ones', async () => {
		const user = await strategy.validate(
			'dev:u1:e@x.com:direccion,fake,it_ops',
		);
		assert.deepEqual(user.roles, ['direccion', 'it_ops']);
	});
});

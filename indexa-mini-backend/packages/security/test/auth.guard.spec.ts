import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '../src/guards/auth.guard';
import type { TokenValidationStrategy } from '../src/interfaces/token-validation-strategy.interface';
import type { AuthenticatedUser } from '../src/interfaces/authenticated-user.interface';

function createMockContext(
	headers: Record<string, string> = {},
	handlerMetadata: Record<string, unknown> = {},
): {
	context: ExecutionContext;
	request: { headers: Record<string, string>; user?: AuthenticatedUser };
} {
	const request = {
		headers,
		user: undefined as AuthenticatedUser | undefined,
	};

	const context = {
		switchToHttp: () => ({ getRequest: () => request }),
		getHandler: () => ({}),
		getClass: () => ({}),
	} as unknown as ExecutionContext;

	return { context, request };
}

function createMockReflector(isPublic = false): Reflector {
	return {
		getAllAndOverride: () => isPublic,
	} as unknown as Reflector;
}

function createMockStrategy(user?: AuthenticatedUser): TokenValidationStrategy {
	return {
		validate: async (_token: string) => {
			if (!user) throw new UnauthorizedException('Invalid token');
			return user;
		},
	};
}

const validUser: AuthenticatedUser = {
	sub: 'user-1',
	email: 'test@firma.com',
	displayName: 'test',
	roles: ['direccion', 'it_ops'],
};

describe('AuthGuard', () => {
	let guard: AuthGuard;

	describe('when endpoint is public', () => {
		beforeEach(() => {
			guard = new AuthGuard(
				createMockReflector(true),
				createMockStrategy(),
			);
		});

		it('should allow access without token', async () => {
			const { context } = createMockContext();
			const result = await guard.canActivate(context);
			assert.equal(result, true);
		});
	});

	describe('when endpoint requires auth', () => {
		beforeEach(() => {
			guard = new AuthGuard(
				createMockReflector(false),
				createMockStrategy(validUser),
			);
		});

		it('should reject request without authorization header', async () => {
			const { context } = createMockContext();
			await assert.rejects(
				() => guard.canActivate(context),
				UnauthorizedException,
			);
		});

		it('should reject request with malformed header', async () => {
			const { context } = createMockContext({
				authorization: 'Basic abc123',
			});
			await assert.rejects(
				() => guard.canActivate(context),
				UnauthorizedException,
			);
		});

		it('should accept valid Bearer token and attach user', async () => {
			const { context, request } = createMockContext({
				authorization: 'Bearer valid-token',
			});
			const result = await guard.canActivate(context);
			assert.equal(result, true);
			assert.deepEqual(request.user, validUser);
		});
	});

	describe('when token validation fails', () => {
		beforeEach(() => {
			guard = new AuthGuard(
				createMockReflector(false),
				createMockStrategy(undefined),
			);
		});

		it('should throw UnauthorizedException', async () => {
			const { context } = createMockContext({
				authorization: 'Bearer bad-token',
			});
			await assert.rejects(
				() => guard.canActivate(context),
				UnauthorizedException,
			);
		});
	});
});

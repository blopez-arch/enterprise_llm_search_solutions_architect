import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { UnauthorizedException } from '@nestjs/common';
import { AuthGuard, SESSION_COOKIE_NAME } from '../src/guards/auth.guard.ts';
import { SessionService } from '../src/services/session.service.ts';
import type { AuthenticatedUser } from '../src/interfaces/authenticated-user.interface.ts';
import type { TokenValidationStrategy } from '../src/interfaces/token-validation-strategy.interface.ts';

// Mock Reflector
class MockReflector {
	private publicValue = false;
	private optionalAuthValue = false;

	setPublic(value: boolean): void {
		this.publicValue = value;
	}

	setOptionalAuth(value: boolean): void {
		this.optionalAuthValue = value;
	}

	getAllAndOverride(key: string): boolean {
		if (key === 'isOptionalAuth') return this.optionalAuthValue;
		return this.publicValue;
	}
}

// Mock TokenValidationStrategy
class MockTokenStrategy implements TokenValidationStrategy {
	async validate(token: string): Promise<AuthenticatedUser> {
		if (token === 'valid-token') {
			return {
				sub: 'user-1',
				email: 'test@firma.com',
				displayName: 'Test User',
				roles: ['operacion'],
			};
		}
		throw new UnauthorizedException('Invalid token');
	}
}

function createMockContext(
	overrides: {
		headers?: Record<string, string>;
		cookies?: Record<string, string>;
	} = {},
) {
	const request = {
		headers: overrides.headers ?? {},
		cookies: overrides.cookies ?? {},
		user: undefined as AuthenticatedUser | undefined,
	};

	return {
		switchToHttp: () => ({
			getRequest: () => request,
		}),
		getHandler: () => ({}),
		getClass: () => ({}),
		request,
	};
}

describe('AuthGuard (dual auth)', () => {
	let reflector: MockReflector;
	let tokenStrategy: MockTokenStrategy;
	let sessionService: SessionService;

	beforeEach(() => {
		reflector = new MockReflector();
		tokenStrategy = new MockTokenStrategy();
		sessionService = new SessionService();
	});

	describe('public endpoints', () => {
		it('allows access to @Public() endpoints without auth', async () => {
			reflector.setPublic(true);
			const guard = new AuthGuard(
				reflector as any,
				tokenStrategy,
				undefined,
				sessionService,
			);

			const ctx = createMockContext();
			const result = await guard.canActivate(ctx as any);
			assert.equal(result, true);
		});
	});

	describe('Bearer token auth', () => {
		it('authenticates with valid Bearer token', async () => {
			const guard = new AuthGuard(
				reflector as any,
				tokenStrategy,
				undefined,
				sessionService,
			);

			const ctx = createMockContext({
				headers: { authorization: 'Bearer valid-token' },
			});
			const result = await guard.canActivate(ctx as any);
			assert.equal(result, true);
			assert.equal(ctx.request.user?.email, 'test@firma.com');
		});

		it('rejects invalid Bearer token', async () => {
			const guard = new AuthGuard(
				reflector as any,
				tokenStrategy,
				undefined,
				sessionService,
			);

			const ctx = createMockContext({
				headers: { authorization: 'Bearer bad-token' },
			});
			await assert.rejects(
				() => guard.canActivate(ctx as any),
				UnauthorizedException,
			);
		});

		it('rejects missing authorization header', async () => {
			const guard = new AuthGuard(
				reflector as any,
				tokenStrategy,
				undefined,
				sessionService,
			);

			const ctx = createMockContext();
			await assert.rejects(
				() => guard.canActivate(ctx as any),
				UnauthorizedException,
			);
		});
	});

	describe('optional auth endpoints', () => {
		it('allows missing credentials without setting request.user', async () => {
			reflector.setOptionalAuth(true);
			const guard = new AuthGuard(
				reflector as any,
				tokenStrategy,
				undefined,
				sessionService,
			);
			const ctx = createMockContext();

			const result = await guard.canActivate(ctx as any);

			assert.equal(result, true);
			assert.equal(ctx.request.user, undefined);
		});

		it('attaches user from valid bearer token when present', async () => {
			reflector.setOptionalAuth(true);
			const guard = new AuthGuard(
				reflector as any,
				tokenStrategy,
				undefined,
				sessionService,
			);
			const ctx = createMockContext({
				headers: { authorization: 'Bearer valid-token' },
			});

			const result = await guard.canActivate(ctx as any);

			assert.equal(result, true);
			assert.equal(ctx.request.user?.email, 'test@firma.com');
		});

		it('rejects invalid bearer token even when auth is optional', async () => {
			reflector.setOptionalAuth(true);
			const guard = new AuthGuard(
				reflector as any,
				tokenStrategy,
				undefined,
				sessionService,
			);
			const ctx = createMockContext({
				headers: { authorization: 'Bearer bad-token' },
			});

			await assert.rejects(
				() => guard.canActivate(ctx as any),
				UnauthorizedException,
			);
		});
	});

	describe('session cookie auth', () => {
		it('authenticates with valid session cookie', async () => {
			const sessionUser: AuthenticatedUser = {
				sub: 'user-session',
				email: 'session@firma.com',
				displayName: 'Session User',
				roles: ['direccion'],
			};

			const sessionLookup = async (hash: string) => {
				return hash ? sessionUser : null;
			};

			const guard = new AuthGuard(
				reflector as any,
				tokenStrategy,
				sessionLookup,
				sessionService,
			);

			const ctx = createMockContext({
				cookies: { [SESSION_COOKIE_NAME]: 'valid-session-id' },
			});
			const result = await guard.canActivate(ctx as any);
			assert.equal(result, true);
			assert.equal(ctx.request.user?.email, 'session@firma.com');
		});

		it('falls back to Bearer token when session is invalid', async () => {
			const sessionLookup = async () => null;

			const guard = new AuthGuard(
				reflector as any,
				tokenStrategy,
				sessionLookup,
				sessionService,
			);

			const ctx = createMockContext({
				cookies: { [SESSION_COOKIE_NAME]: 'expired-session' },
				headers: { authorization: 'Bearer valid-token' },
			});
			const result = await guard.canActivate(ctx as any);
			assert.equal(result, true);
			assert.equal(ctx.request.user?.email, 'test@firma.com');
		});

		it('session cookie takes priority over Bearer token', async () => {
			const sessionUser: AuthenticatedUser = {
				sub: 'session-user',
				email: 'session@firma.com',
				displayName: 'Session User',
				roles: ['direccion'],
			};

			const sessionLookup = async () => sessionUser;

			const guard = new AuthGuard(
				reflector as any,
				tokenStrategy,
				sessionLookup,
				sessionService,
			);

			const ctx = createMockContext({
				cookies: { [SESSION_COOKIE_NAME]: 'valid-session' },
				headers: { authorization: 'Bearer valid-token' },
			});
			const result = await guard.canActivate(ctx as any);
			assert.equal(result, true);
			// Session user should win over Bearer token user
			assert.equal(ctx.request.user?.email, 'session@firma.com');
		});
	});

	describe('no session lookup configured', () => {
		it('skips session check and uses Bearer when no session lookup', async () => {
			const guard = new AuthGuard(reflector as any, tokenStrategy);

			const ctx = createMockContext({
				cookies: { [SESSION_COOKIE_NAME]: 'some-session' },
				headers: { authorization: 'Bearer valid-token' },
			});
			const result = await guard.canActivate(ctx as any);
			assert.equal(result, true);
			assert.equal(ctx.request.user?.email, 'test@firma.com');
		});
	});
});

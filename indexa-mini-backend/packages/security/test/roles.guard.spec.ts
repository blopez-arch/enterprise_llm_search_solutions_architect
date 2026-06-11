import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../src/guards/roles.guard';
import type { AuthenticatedUser } from '../src/interfaces/authenticated-user.interface';
import type { AccessRoleTag } from '@indexa/contracts';

function createMockContext(user?: AuthenticatedUser): ExecutionContext {
	const request = { user };
	return {
		switchToHttp: () => ({ getRequest: () => request }),
		getHandler: () => ({}),
		getClass: () => ({}),
	} as unknown as ExecutionContext;
}

function createMockReflector(roles: AccessRoleTag[] | undefined): Reflector {
	return {
		getAllAndOverride: () => roles,
	} as unknown as Reflector;
}

const userDireccion: AuthenticatedUser = {
	sub: 'u1',
	email: 'dir@firma.com',
	displayName: 'Director',
	roles: ['direccion'],
};

const userContabilidad: AuthenticatedUser = {
	sub: 'u2',
	email: 'cont@firma.com',
	displayName: 'Contador',
	roles: ['contabilidad_fiscal'],
};

describe('RolesGuard', () => {
	describe('when no roles are required', () => {
		it('should allow any authenticated user (undefined roles)', () => {
			const guard = new RolesGuard(createMockReflector(undefined));
			const context = createMockContext(userDireccion);
			assert.equal(guard.canActivate(context), true);
		});

		it('should allow any authenticated user (empty roles)', () => {
			const guard = new RolesGuard(createMockReflector([]));
			const context = createMockContext(userContabilidad);
			assert.equal(guard.canActivate(context), true);
		});
	});

	describe('when roles are required', () => {
		let guard: RolesGuard;

		beforeEach(() => {
			guard = new RolesGuard(
				createMockReflector(['direccion', 'it_ops']),
			);
		});

		it('should allow user with matching role', () => {
			const context = createMockContext(userDireccion);
			assert.equal(guard.canActivate(context), true);
		});

		it('should deny user without matching role', () => {
			const context = createMockContext(userContabilidad);
			assert.throws(() => guard.canActivate(context), ForbiddenException);
		});

		it('should throw ForbiddenException when no user context', () => {
			const context = createMockContext(undefined);
			assert.throws(() => guard.canActivate(context), ForbiddenException);
		});
	});
});

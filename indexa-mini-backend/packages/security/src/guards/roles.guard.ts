import {
	CanActivate,
	ExecutionContext,
	ForbiddenException,
	Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AccessRoleTag } from '@indexa/contracts';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';

/**
 * Guard that checks if the authenticated user has the required roles.
 * Works in conjunction with @Roles() decorator.
 * If no roles are specified on the handler, access is granted to any authenticated user.
 */
@Injectable()
export class RolesGuard implements CanActivate {
	constructor(private readonly reflector: Reflector) {}

	canActivate(context: ExecutionContext): boolean {
		const requiredRoles = this.reflector.getAllAndOverride<
			AccessRoleTag[] | undefined
		>(ROLES_KEY, [context.getHandler(), context.getClass()]);

		// No roles specified → any authenticated user can access
		if (!requiredRoles || requiredRoles.length === 0) {
			return true;
		}

		const request = context.switchToHttp().getRequest();
		const user: AuthenticatedUser | undefined = request.user;

		if (!user) {
			throw new ForbiddenException('User context not available');
		}

		const hasRole = requiredRoles.some((role) => user.roles.includes(role));

		if (!hasRole) {
			throw new ForbiddenException(
				`Insufficient permissions. Required: ${requiredRoles.join(', ')}`,
			);
		}

		return true;
	}
}

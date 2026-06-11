import { SetMetadata } from '@nestjs/common';
import type { AccessRoleTag } from '@indexa/contracts';

export const ROLES_KEY = 'roles';

/**
 * Decorator that sets required roles for an endpoint.
 * Used by RolesGuard to enforce authorization.
 *
 * @example
 * @Roles('direccion', 'it_ops')
 * @Get('admin/settings')
 * getSettings() { ... }
 */
export const Roles = (...roles: AccessRoleTag[]) =>
	SetMetadata(ROLES_KEY, roles);

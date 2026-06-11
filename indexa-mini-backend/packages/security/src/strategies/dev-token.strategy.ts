import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { AccessRoleTag } from '@indexa/contracts';
import { ACCESS_ROLE_TAGS } from '@indexa/contracts';
import type { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';
import type { TokenValidationStrategy } from '../interfaces/token-validation-strategy.interface.js';

/**
 * Development-only token strategy for testing without a real IdP.
 *
 * Token format: "dev:<sub>:<email>:<roles_comma_separated>"
 * Example: "dev:user-1:admin@firma.com:direccion,it_ops"
 *
 * ⚠️ NOT FOR PRODUCTION. Replace with real IdP adapter (Firebase, Auth0, etc.).
 */
@Injectable()
export class DevTokenStrategy implements TokenValidationStrategy {
	async validate(token: string): Promise<AuthenticatedUser> {
		if (!token.startsWith('dev:')) {
			throw new UnauthorizedException('Invalid dev token format');
		}

		const parts = token.split(':');
		if (parts.length < 4) {
			throw new UnauthorizedException(
				'Dev token must have format dev:<sub>:<email>:<roles>',
			);
		}

		const [, sub, email, rolesStr] = parts;
		const roles = rolesStr
			.split(',')
			.filter((r): r is AccessRoleTag =>
				ACCESS_ROLE_TAGS.includes(r as AccessRoleTag),
			);

		if (roles.length === 0) {
			throw new UnauthorizedException(
				'Dev token must include at least one valid role',
			);
		}

		return {
			sub,
			email,
			displayName: email.split('@')[0],
			roles,
		};
	}
}

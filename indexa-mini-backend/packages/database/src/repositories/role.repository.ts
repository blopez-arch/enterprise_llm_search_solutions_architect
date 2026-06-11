import type { AccessRoleTag } from '@indexa/contracts';
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database.service';

const DEFAULT_ROLE: AccessRoleTag = 'superadmin';

@Injectable()
export class RoleRepository {
	constructor(private readonly db: DatabaseService) {}

	/**
	 * Resolves the active access roles for a user via:
	 * principals → roleAssignments → roles.
	 * Returns default role ('operacion') if no roles are assigned.
	 */
	async resolveRolesForUser(userId: string): Promise<AccessRoleTag[]> {
		const assignments = await this.db.client.userRoleAssignment.findMany({
			where: {
				principal: { userId },
				status: 'active',
			},
			include: { role: true },
		});

		const roles = assignments
			.map((a) => a.role.key as AccessRoleTag)
			.filter(Boolean);

		return roles.length > 0 ? roles : [DEFAULT_ROLE];
	}
}

import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database.service';

const DEFAULT_TENANT_ID = '78933063-0eeb-4c3f-b483-e22842c113bb';

@Injectable()
export class UserRepository {
	constructor(private readonly db: DatabaseService) {}

	async findByEmail(email: string, tenantId = DEFAULT_TENANT_ID) {
		return this.db.client.user.findFirst({
			where: { email, tenantId },
		});
	}

	async findById(userId: string) {
		return this.db.client.user.findUnique({
			where: { userId },
		});
	}

	async create(data: {
		email: string;
		displayName: string;
		tenantId?: string;
	}) {
		console.log(
			'Tenant ID for new user:',
			data.tenantId ?? DEFAULT_TENANT_ID,
		);
		return this.db.client.user.create({
			data: {
				tenantId: data.tenantId ?? DEFAULT_TENANT_ID,
				email: data.email,
				displayName: data.displayName,
				lastLoginAt: new Date(),
			},
		});
	}

	async updateLastLogin(userId: string, displayName?: string) {
		return this.db.client.user.update({
			where: { userId },
			data: {
				lastLoginAt: new Date(),
				...(displayName != null && { displayName }),
			},
		});
	}
}

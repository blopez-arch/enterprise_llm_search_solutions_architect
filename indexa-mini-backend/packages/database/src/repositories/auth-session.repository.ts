import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database.service';

const DEFAULT_TENANT_ID = '78933063-0eeb-4c3f-b483-e22842c113bb';

@Injectable()
export class AuthSessionRepository {
	constructor(private readonly db: DatabaseService) {}

	async create(data: {
		userId: string;
		googleIdentityId: string;
		sessionHash: string;
		expiresAt: Date;
		ipHash?: string;
		userAgentHash?: string;
		tenantId?: string;
	}) {
		return this.db.client.authSession.create({
			data: {
				tenantId: data.tenantId ?? DEFAULT_TENANT_ID,
				userId: data.userId,
				googleIdentityId: data.googleIdentityId,
				sessionHash: data.sessionHash,
				ipHash: data.ipHash,
				userAgentHash: data.userAgentHash,
				expiresAt: data.expiresAt,
				lastSeenAt: new Date(),
			},
		});
	}

	/**
	 * Find an active session by its hash, including the user and their roles.
	 */
	async findByHashWithUserAndRoles(sessionHash: string) {
		return this.db.client.authSession.findUnique({
			where: { sessionHash },
			include: {
				user: {
					include: {
						principals: {
							include: {
								roleAssignments: {
									where: { status: 'active' },
									include: { role: true },
								},
							},
						},
					},
				},
			},
		});
	}

	async expire(authSessionId: string) {
		return this.db.client.authSession.update({
			where: { authSessionId },
			data: { status: 'expired' },
		});
	}

	async revoke(sessionHash: string) {
		return this.db.client.authSession.updateMany({
			where: { sessionHash, status: 'active' },
			data: { status: 'revoked', revokedAt: new Date() },
		});
	}

	async updateLastSeen(authSessionId: string) {
		return this.db.client.authSession.update({
			where: { authSessionId },
			data: { lastSeenAt: new Date() },
		});
	}
}

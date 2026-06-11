import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database.service';

@Injectable()
export class GoogleIdentityRepository {
	constructor(private readonly db: DatabaseService) {}

	async findBySubject(googleSubject: string) {
		return this.db.client.googleIdentity.findUnique({
			where: { googleSubject },
			include: { user: true },
		});
	}

	async create(data: {
		userId: string;
		googleSubject: string;
		email: string;
		hostedDomain?: string;
		displayName?: string;
		avatarUrl?: string;
	}) {
		return this.db.client.googleIdentity.create({
			data: {
				userId: data.userId,
				googleSubject: data.googleSubject,
				email: data.email,
				hostedDomain: data.hostedDomain,
				displayName: data.displayName,
				avatarUrl: data.avatarUrl,
				lastSeenAt: new Date(),
			},
		});
	}

	async updateLastSeen(
		googleIdentityId: string,
		data?: { displayName?: string; avatarUrl?: string },
	) {
		return this.db.client.googleIdentity.update({
			where: { googleIdentityId },
			data: {
				lastSeenAt: new Date(),
				...(data?.displayName != null && {
					displayName: data.displayName,
				}),
				...(data?.avatarUrl != null && {
					avatarUrl: data.avatarUrl,
				}),
			},
		});
	}
}

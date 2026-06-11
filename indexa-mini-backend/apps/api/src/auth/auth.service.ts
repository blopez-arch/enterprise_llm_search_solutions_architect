import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { AccessRoleTag } from '@indexa/contracts';
import {
	GoogleTokenStrategy,
	DomainAllowlist,
	SessionService,
} from '@indexa/security';
import {
	UserRepository,
	GoogleIdentityRepository,
	AuthSessionRepository,
	RoleRepository,
} from '@indexa/database';

export interface LoginResult {
	sub: string;
	email: string;
	displayName: string;
	roles: AccessRoleTag[];
	sessionId: string;
}

@Injectable()
export class AuthService {
	private readonly logger = new Logger(AuthService.name);

	constructor(
		private readonly googleStrategy: GoogleTokenStrategy,
		private readonly domainAllowlist: DomainAllowlist,
		private readonly sessionService: SessionService,
		private readonly userRepo: UserRepository,
		private readonly googleIdentityRepo: GoogleIdentityRepository,
		private readonly authSessionRepo: AuthSessionRepository,
		private readonly roleRepo: RoleRepository,
	) {}

	/**
	 * Validates a Google ID token, provisions or updates the user,
	 * creates a session, and returns login info + session ID.
	 */
	async loginWithGoogle(
		idToken: string,
		meta: { ip: string; userAgent: string },
	): Promise<LoginResult> {
		// 1. Validate Google ID token
		const identity = await this.googleStrategy.verify(idToken);

		// 2. Check domain allowlist (fail-closed)
		if (!this.domainAllowlist.isAllowed(identity.hostedDomain)) {
			this.logger.warn(
				`Login rejected: domain ${identity.hostedDomain ?? 'none'} not in allowlist for ${identity.email}`,
			);
			throw new UnauthorizedException('Email domain is not authorized');
		}

		// 3. Find or create user + google identity
		const { userId, googleIdentityId, roles } =
			await this.provisionUser(identity);

		// 4. Create session
		const session = this.sessionService.createSession();

		await this.authSessionRepo.create({
			userId,
			googleIdentityId,
			sessionHash: session.sessionHash,
			expiresAt: session.expiresAt,
			ipHash: this.hashValue(meta.ip),
			userAgentHash: this.hashValue(meta.userAgent),
		});

		this.logger.log(`Login success: ${identity.email} (${userId})`);

		return {
			sub: userId,
			email: identity.email,
			displayName: identity.displayName ?? identity.email.split('@')[0],
			roles,
			sessionId: session.sessionId,
		};
	}

	/**
	 * Revokes the session associated with the given cookie session ID.
	 */
	async logout(sessionId: string): Promise<void> {
		const sessionHash = this.sessionService.hashSessionId(sessionId);
		await this.authSessionRepo.revoke(sessionHash);
	}

	// ── Private ──────────────────────────────────────────────────────

	private async provisionUser(identity: {
		sub: string;
		email: string;
		displayName: string;
		hostedDomain?: string;
		avatarUrl?: string;
	}): Promise<{
		userId: string;
		googleIdentityId: string;
		roles: AccessRoleTag[];
	}> {
		const existingIdentity = await this.googleIdentityRepo.findBySubject(
			identity.sub,
		);

		let userId: string;
		let googleIdentityId: string;

		if (existingIdentity) {
			userId = existingIdentity.userId;
			googleIdentityId = existingIdentity.googleIdentityId;

			await this.googleIdentityRepo.updateLastSeen(googleIdentityId, {
				displayName: identity.displayName,
				avatarUrl: identity.avatarUrl,
			});

			await this.userRepo.updateLastLogin(userId, identity.displayName);
		} else {
			let user = await this.userRepo.findByEmail(identity.email);

			if (!user) {
				user = await this.userRepo.create({
					email: identity.email,
					displayName: identity.displayName,
				});
			}

			userId = user.userId;

			const newIdentity = await this.googleIdentityRepo.create({
				userId,
				googleSubject: identity.sub,
				email: identity.email,
				hostedDomain: identity.hostedDomain,
				displayName: identity.displayName,
				avatarUrl: identity.avatarUrl,
			});

			googleIdentityId = newIdentity.googleIdentityId;
		}

		const roles = await this.roleRepo.resolveRolesForUser(userId);

		return { userId, googleIdentityId, roles };
	}

	private hashValue(value: string): string {
		return createHash('sha256').update(value).digest('hex');
	}
}

import type { AccessRoleTag } from '@indexa/contracts';
import { AuthSessionRepository, DatabaseModule } from '@indexa/database';
import type { AuthenticatedUser, SessionLookupFn } from '@indexa/security';
import {
	ALLOWED_DOMAINS,
	AuthGuard,
	DevTokenStrategy,
	DomainAllowlist,
	GoogleTokenStrategy,
	RolesGuard,
	SESSION_LOOKUP,
	SessionService,
	TOKEN_VALIDATION_STRATEGY,
} from '@indexa/security';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
	imports: [ConfigModule, DatabaseModule],
	controllers: [AuthController],
	providers: [
		AuthService,
		// Google Token Strategy
		{
			provide: GoogleTokenStrategy,
			useFactory: (config: ConfigService) => {
				const clientId =
					config.get<string>('GOOGLE_CLIENT_ID') ??
					'placeholder-client-id';
				return new GoogleTokenStrategy(clientId);
			},
			inject: [ConfigService],
		},
		// Domain Allowlist
		{
			provide: ALLOWED_DOMAINS,
			useFactory: (config: ConfigService) => {
				const domains = config.get<string>('AUTH_ALLOWED_DOMAINS');
				return domains ? domains.split(',').map((d) => d.trim()) : [];
			},
			inject: [ConfigService],
		},
		DomainAllowlist,
		// Session Service
		{
			provide: SessionService,
			useFactory: (config: ConfigService) => {
				const ttlDays = config.get<number>('SESSION_TTL_DAYS', 14);
				return new SessionService(ttlDays * 24 * 60 * 60 * 1000);
			},
			inject: [ConfigService],
		},
		// Session lookup for AuthGuard — uses AuthSessionRepository
		{
			provide: SESSION_LOOKUP,
			useFactory: (
				authSessionRepo: AuthSessionRepository,
				sessionService: SessionService,
			): SessionLookupFn => {
				return async (
					sessionHash: string,
				): Promise<AuthenticatedUser | null> => {
					const session =
						await authSessionRepo.findByHashWithUserAndRoles(
							sessionHash,
						);

					if (!session || session.status !== 'active') {
						return null;
					}

					if (sessionService.isExpired(session.expiresAt)) {
						await authSessionRepo.expire(session.authSessionId);
						return null;
					}

					await authSessionRepo.updateLastSeen(session.authSessionId);

					const roles: AccessRoleTag[] =
						session.user.principals.flatMap((p: any) =>
							p.roleAssignments.map(
								(a: any) => a.role.key as AccessRoleTag,
							),
						);

					return {
						sub: session.user.userId,
						email: session.user.email,
						displayName: session.user.displayName,
						roles:
							roles.length > 0
								? roles
								: ['superadmin' as AccessRoleTag],
					};
				};
			},
			inject: [AuthSessionRepository, SessionService],
		},
		// Bearer token strategy (dev/testing fallback)
		{
			provide: TOKEN_VALIDATION_STRATEGY,
			useClass: DevTokenStrategy,
		},
		// Global guards
		{
			provide: APP_GUARD,
			useClass: AuthGuard,
		},
		{
			provide: APP_GUARD,
			useClass: RolesGuard,
		},
	],
	exports: [
		TOKEN_VALIDATION_STRATEGY,
		GoogleTokenStrategy,
		DomainAllowlist,
		SessionService,
	],
})
export class AuthModule {}

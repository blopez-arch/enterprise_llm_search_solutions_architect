import {
	CanActivate,
	ExecutionContext,
	Inject,
	Injectable,
	Optional,
	UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_OPTIONAL_AUTH_KEY } from '../decorators/optional-auth.decorator.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import {
	TOKEN_VALIDATION_STRATEGY,
	type TokenValidationStrategy,
} from '../interfaces/token-validation-strategy.interface.js';
import type { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';
import { SessionService } from '../services/session.service.js';

export const SESSION_COOKIE_NAME = 'indexa_sid';

export type SessionLookupFn = (
	sessionHash: string,
) => Promise<AuthenticatedUser | null>;

export const SESSION_LOOKUP = Symbol('SESSION_LOOKUP');

@Injectable()
export class AuthGuard implements CanActivate {
	constructor(
		private readonly reflector: Reflector,
		@Inject(TOKEN_VALIDATION_STRATEGY)
		private readonly tokenStrategy: TokenValidationStrategy,
		@Optional()
		@Inject(SESSION_LOOKUP)
		private readonly sessionLookup?: SessionLookupFn,
		@Optional()
		private readonly sessionService?: SessionService,
	) {}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		const isPublic = this.reflector.getAllAndOverride<boolean>(
			IS_PUBLIC_KEY,
			[context.getHandler(), context.getClass()],
		);
		if (isPublic) return true;

		const isOptionalAuth = this.reflector.getAllAndOverride<boolean>(
			IS_OPTIONAL_AUTH_KEY,
			[context.getHandler(), context.getClass()],
		);
		const request = context.switchToHttp().getRequest();

		const user = await this.trySessionCookie(request);
		if (user) {
			request.user = user;
			return true;
		}

		const token = this.extractTokenFromHeader(request);
		if (!token) {
			if (isOptionalAuth) return true;
			throw new UnauthorizedException(
				'Missing or malformed authorization header',
			);
		}

		try {
			const tokenUser = await this.tokenStrategy.validate(token);
			request.user = tokenUser;
		} catch {
			throw new UnauthorizedException('Invalid or expired token');
		}

		return true;
	}

	private async trySessionCookie(request: {
		cookies?: Record<string, string>;
	}): Promise<AuthenticatedUser | null> {
		if (!this.sessionLookup || !this.sessionService) return null;

		const sessionId = request.cookies?.[SESSION_COOKIE_NAME];
		if (!sessionId) return null;

		const sessionHash = this.sessionService.hashSessionId(sessionId);
		return this.sessionLookup(sessionHash);
	}

	private extractTokenFromHeader(request: {
		headers: Record<string, string | undefined>;
	}): string | undefined {
		const authorization = request.headers['authorization'];
		if (!authorization) return undefined;

		const [type, token] = authorization.split(' ');
		return type === 'Bearer' ? token : undefined;
	}
}

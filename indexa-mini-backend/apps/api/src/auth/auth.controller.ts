import type { AuthenticatedUser } from '@indexa/security';
import { CurrentUser, Public, SESSION_COOKIE_NAME } from '@indexa/security';
import {
	Body,
	Controller,
	Get,
	HttpCode,
	HttpStatus,
	Post,
	Req,
	Res,
	UnauthorizedException,
} from '@nestjs/common';
import {
	ApiBody,
	ApiCookieAuth,
	ApiOkResponse,
	ApiOperation,
	ApiTags,
	ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { AuthMeResponseDto } from './dto/auth-me-response.dto';
import { GoogleLoginDto } from './dto/google-login.dto';

/** Default session cookie max age: 14 days in milliseconds. */
const COOKIE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
	constructor(private readonly authService: AuthService) {}

	@Public()
	@Post('google/session')
	@HttpCode(HttpStatus.OK)
	@ApiOperation({
		summary: 'Create Google session',
		description:
			'Verifies a Google ID token, creates a backend session, and sets the session cookie.',
	})
	@ApiBody({ type: GoogleLoginDto })
	@ApiOkResponse({
		type: AuthMeResponseDto,
		description: 'Session created and authenticated user returned.',
		headers: {
			'Set-Cookie': {
				description:
					'HTTP-only session cookie used for authenticated API requests.',
				schema: { type: 'string' },
			},
		},
	})
	@ApiUnauthorizedResponse({
		description: 'Missing or invalid Google ID token.',
	})
	async googleLogin(
		@Body() body: GoogleLoginDto,
		@Req() req: any,
		@Res({ passthrough: true }) res: any,
	) {
		if (!body.idToken) {
			throw new UnauthorizedException('Missing idToken');
		}

		const result = await this.authService.loginWithGoogle(body.idToken, {
			ip: req.ip ?? 'unknown',
			userAgent: req.headers['user-agent'] ?? 'unknown',
		});

		res.cookie(SESSION_COOKIE_NAME, result.sessionId, {
			httpOnly: true,
			secure: process.env.NODE_ENV === 'production',
			sameSite: 'none', // fix para demo en frontend hospedado en dominio distinto al backend
			path: '/',
			maxAge: COOKIE_MAX_AGE_MS,
		});

		return {
			sub: result.sub,
			email: result.email,
			displayName: result.displayName,
			roles: result.roles,
		};
	}

	@Get('me')
	@ApiCookieAuth(SESSION_COOKIE_NAME)
	@ApiOperation({
		summary: 'Get current user',
		description:
			'Returns the authenticated user associated with the session cookie.',
	})
	@ApiOkResponse({
		type: AuthMeResponseDto,
		description: 'Authenticated user returned.',
	})
	@ApiUnauthorizedResponse({
		description: 'Missing or invalid session cookie.',
	})
	getMe(@CurrentUser() user: AuthenticatedUser): AuthMeResponseDto {
		return {
			sub: user.sub,
			email: user.email,
			displayName: user.displayName,
			roles: user.roles,
		};
	}

	@Post('logout')
	@HttpCode(HttpStatus.OK)
	@ApiCookieAuth(SESSION_COOKIE_NAME)
	@ApiOperation({
		summary: 'Log out current user',
		description:
			'Invalidates the current backend session and clears the session cookie.',
	})
	@ApiOkResponse({
		description: 'Session invalidated and logout message returned.',
		schema: {
			type: 'object',
			properties: {
				message: { type: 'string', example: 'Logged out' },
			},
		},
	})
	@ApiUnauthorizedResponse({
		description: 'Missing or invalid session cookie.',
	})
	async logout(
		@Req() req: any,
		@Res({ passthrough: true }) res: any,
		@CurrentUser() user: AuthenticatedUser,
	): Promise<{ message: string }> {
		const sessionId = req.cookies?.[SESSION_COOKIE_NAME];

		if (sessionId) {
			await this.authService.logout(sessionId);
		}

		res.clearCookie(SESSION_COOKIE_NAME, {
			httpOnly: true,
			secure: process.env.NODE_ENV === 'production',
			sameSite: 'lax',
			path: '/',
		});

		return { message: 'Logged out' };
	}
}

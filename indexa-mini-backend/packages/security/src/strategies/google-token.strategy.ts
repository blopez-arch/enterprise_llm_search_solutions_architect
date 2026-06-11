import { Injectable, UnauthorizedException } from '@nestjs/common';
import { OAuth2Client, type TokenPayload } from 'google-auth-library';

export const GOOGLE_CLIENT_ID = Symbol('GOOGLE_CLIENT_ID');

/**
 * Verified Google identity payload returned after ID token validation.
 */
export interface GoogleIdentityPayload {
	/** Google subject identifier (unique per user). */
	readonly sub: string;
	/** User email address. */
	readonly email: string;
	/** Whether the email has been verified by Google. */
	readonly emailVerified: boolean;
	/** Display name from Google profile. */
	readonly displayName: string;
	/** Hosted domain (for Google Workspace accounts). */
	readonly hostedDomain: string | undefined;
	/** Avatar/picture URL. */
	readonly avatarUrl: string | undefined;
}

/**
 * Validates Google ID tokens using the official google-auth-library.
 * This is NOT an OAuth redirect flow — the frontend obtains the ID token
 * via Google Sign-In and sends it to the backend for validation.
 */
@Injectable()
export class GoogleTokenStrategy {
	private readonly client: OAuth2Client;

	constructor(private readonly clientId: string) {
		console.log(
			'Initializing GoogleTokenStrategy with client ID:',
			clientId,
		);
		this.client = new OAuth2Client(clientId);
	}

	/**
	 * Verify a Google ID token and return the identity payload.
	 * @throws UnauthorizedException if the token is invalid, expired, or missing required claims.
	 */
	async verify(idToken: string): Promise<GoogleIdentityPayload> {
		let payload: TokenPayload | undefined;

		try {
			const ticket = await this.client.verifyIdToken({
				idToken,
				audience: this.clientId,
			});
			payload = ticket.getPayload();
		} catch {
			throw new UnauthorizedException('Invalid Google ID token');
		}

		if (!payload) {
			throw new UnauthorizedException('Empty Google token payload');
		}

		if (!payload.email) {
			throw new UnauthorizedException('Google token missing email claim');
		}

		if (!payload.email_verified) {
			throw new UnauthorizedException('Google email is not verified');
		}

		return {
			sub: payload.sub,
			email: payload.email,
			emailVerified: payload.email_verified ?? false,
			displayName: payload.name ?? payload.email.split('@')[0],
			hostedDomain: payload.hd,
			avatarUrl: payload.picture,
		};
	}
}

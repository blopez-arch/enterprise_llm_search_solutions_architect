import type { AuthenticatedUser } from './authenticated-user.interface.js';

/**
 * Strategy interface for token validation.
 * Implementations vary by IdP (Firebase, Auth0, dev mock, etc.).
 * Replace DevTokenStrategy with the real IdP adapter when decided.
 */
export interface TokenValidationStrategy {
	/**
	 * Validates an access token and returns the authenticated user.
	 * @throws UnauthorizedException if the token is invalid or expired.
	 */
	validate(token: string): Promise<AuthenticatedUser>;
}

/** Injection token for the strategy. */
export const TOKEN_VALIDATION_STRATEGY = Symbol('TOKEN_VALIDATION_STRATEGY');

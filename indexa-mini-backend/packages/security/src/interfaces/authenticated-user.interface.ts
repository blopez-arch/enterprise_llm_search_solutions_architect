import type { AccessRoleTag } from '@indexa/contracts';

/**
 * Represents the authenticated user extracted from a validated token.
 * Attached to the request object by AuthGuard.
 */
export interface AuthenticatedUser {
	/** Unique user identifier from the IdP. */
	readonly sub: string;
	/** User email address. */
	readonly email: string;
	/** Display name. */
	readonly displayName: string;
	/** Application roles assigned to this user. */
	readonly roles: readonly AccessRoleTag[];
}

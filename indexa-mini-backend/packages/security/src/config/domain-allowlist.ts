import { Injectable, Inject, Optional } from '@nestjs/common';

export const ALLOWED_DOMAINS = Symbol('ALLOWED_DOMAINS');

/**
 * Corporate domain allowlist for Google authentication.
 * Fail-closed: if no domains are configured, all logins are rejected.
 */
@Injectable()
export class DomainAllowlist {
	private readonly domains: ReadonlySet<string>;

	constructor(
		@Inject(ALLOWED_DOMAINS)
		@Optional()
		allowedDomains?: readonly string[],
	) {
		const filtered = (allowedDomains ?? [])
			.map((d) => d.trim().toLowerCase())
			.filter((d) => d.length > 0);
		this.domains = new Set(filtered);
	}

	/**
	 * Check if a hosted domain is allowed.
	 * Returns false if allowlist is empty (fail-closed).
	 */
	isAllowed(hostedDomain: string | undefined | null): boolean {
		if (this.domains.size === 0) {
			return false;
		}
		if (!hostedDomain) {
			return false;
		}
		return this.domains.has(hostedDomain.toLowerCase());
	}

	/** Whether the allowlist has any domains configured. */
	get isConfigured(): boolean {
		return this.domains.size > 0;
	}
}

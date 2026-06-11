import { Injectable } from '@nestjs/common';
import { randomBytes, createHash } from 'node:crypto';

/** Configuration for session management. */
export interface SessionConfig {
	/** Session TTL in milliseconds. Default: 14 days. */
	readonly sessionTtlMs: number;
	/** Cookie name. Default: 'indexa_sid'. */
	readonly cookieName: string;
	/** Cookie secret for signing. */
	readonly cookieSecret: string;
	/** Whether to set Secure flag on cookies. Default: true in production. */
	readonly secureCookie: boolean;
}

export const SESSION_CONFIG = Symbol('SESSION_CONFIG');

/** Default session TTL: 14 days in milliseconds. */
export const DEFAULT_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Result of session creation — the raw session ID (for the cookie)
 * and the hash (for DB storage).
 */
export interface SessionCreationResult {
	/** Raw session ID to set in the cookie. */
	readonly sessionId: string;
	/** SHA-256 hash of the session ID for DB storage. */
	readonly sessionHash: string;
	/** Expiration date. */
	readonly expiresAt: Date;
}

/**
 * Manages session lifecycle: creation, validation, and revocation.
 * Sessions are stored in PostgreSQL `auth_sessions` — no Redis needed.
 */
@Injectable()
export class SessionService {
	private readonly ttlMs: number;

	constructor(ttlMs: number = DEFAULT_SESSION_TTL_MS) {
		this.ttlMs = ttlMs;
	}

	/**
	 * Generate a new session ID and its hash for DB storage.
	 */
	createSession(): SessionCreationResult {
		const sessionId = randomBytes(32).toString('hex');
		const sessionHash = this.hashSessionId(sessionId);
		const expiresAt = new Date(Date.now() + this.ttlMs);

		return { sessionId, sessionHash, expiresAt };
	}

	/**
	 * Hash a session ID for secure storage and lookup.
	 */
	hashSessionId(sessionId: string): string {
		return createHash('sha256').update(sessionId).digest('hex');
	}

	/**
	 * Check if a session has expired.
	 */
	isExpired(expiresAt: Date | null | undefined): boolean {
		if (!expiresAt) return true;
		return new Date() > expiresAt;
	}
}

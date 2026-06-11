/**
 * Health and readiness contracts for Indexa Mini API.
 *
 * - Health (`GET /health`): "the app is alive" — shallow check.
 * - Readiness (`GET /readiness`): "the app can serve traffic" — deep dependency checks.
 *
 * Readiness must validate: PostgreSQL, Google Drive, Document AI,
 * Vertex AI Embeddings, Vertex AI Vector Search, and contracts config.
 */

import type { ISODateTime } from './timestamps.js';

// ─── DependencyName ────────────────────────────────────────────────────────────
/** Known external dependencies the service relies on. */
export type DependencyName =
	| 'postgresql'
	| 'redis'
	| 'google_drive'
	| 'document_ai'
	| 'vertex_embeddings'
	| 'vertex_vector_search'
	| 'pubsub'
	| 'secret_manager'
	| 'contracts';

/** All valid dependency names for runtime validation. */
export const DEPENDENCY_NAMES: readonly DependencyName[] = [
	'postgresql',
	'redis',
	'google_drive',
	'document_ai',
	'vertex_embeddings',
	'vertex_vector_search',
	'pubsub',
	'secret_manager',
	'contracts',
] as const;

// ─── DependencyHealth ──────────────────────────────────────────────────────────
/** Health state of a single dependency. */
export type DependencyHealth = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

/** All valid dependency health states for runtime validation. */
export const DEPENDENCY_HEALTH_STATES: readonly DependencyHealth[] = [
	'healthy',
	'degraded',
	'unhealthy',
	'unknown',
] as const;

// ─── DependencyStatus ──────────────────────────────────────────────────────────
/** Status report for a single dependency. */
export interface DependencyStatus {
	/** Which dependency. */
	readonly name: DependencyName;
	/** Current health state. */
	readonly status: DependencyHealth;
	/** Response time of the health check in milliseconds. */
	readonly latencyMs?: number;
	/** Human-readable detail (e.g. "connection pool exhausted"). Never secrets. */
	readonly message?: string;
	/** When this check was last executed. */
	readonly lastCheckedAt?: ISODateTime;
}

// ─── HealthResponse ────────────────────────────────────────────────────────────
/**
 * Shallow health probe response (`GET /health`).
 * Used by load balancers and container orchestrators.
 */
export interface HealthResponse {
	/** Overall service status. */
	readonly status: 'ok' | 'degraded' | 'unhealthy';
	/** Service version (from package.json or build metadata). */
	readonly version: string;
	/** ISO 8601 timestamp of the response. */
	readonly timestamp: ISODateTime;
	/** Uptime in seconds since last restart. */
	readonly uptimeSeconds: number;
}

// ─── ReadinessResponse ─────────────────────────────────────────────────────────
/**
 * Deep readiness probe response (`GET /readiness`).
 * Verifies all critical dependencies before accepting traffic.
 */
export interface ReadinessResponse {
	/** Overall readiness verdict. */
	readonly ready: boolean;
	/** Overall status summary. */
	readonly status: 'ready' | 'degraded' | 'not_ready';
	/** Per-dependency status reports. */
	readonly dependencies: readonly DependencyStatus[];
	/** Service version. */
	readonly version: string;
	/** ISO 8601 timestamp of the response. */
	readonly timestamp: ISODateTime;
	/** Total time spent running all dependency checks (ms). */
	readonly totalCheckDurationMs: number;
}

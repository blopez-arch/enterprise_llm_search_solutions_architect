/**
 * Error contracts for consistent, secure error responses across the Indexa Mini API.
 *
 * Rules:
 * - Never expose internal secrets, tokens, or raw stack traces.
 * - Every error includes traceId and correlationId for observability.
 * - ErrorCode is a finite, documented enum — not free-form strings.
 */

import type { TraceId, CorrelationId } from './ids.js';
import type { ISODateTime } from './timestamps.js';

// ─── ErrorCode ─────────────────────────────────────────────────────────────────
/**
 * Catalogue of machine-readable error codes.
 * Each code maps to one HTTP status and one user-safe message template.
 */
export type ErrorCode =
	| 'VALIDATION_ERROR'
	| 'UNAUTHORIZED'
	| 'FORBIDDEN'
	| 'NOT_FOUND'
	| 'CONFLICT'
	| 'RATE_LIMITED'
	| 'SEARCH_QUERY_INVALID'
	| 'SEARCH_TIMEOUT'
	| 'SEARCH_INDEX_UNAVAILABLE'
	| 'EMBEDDING_SERVICE_ERROR'
	| 'DOCUMENT_AI_ERROR'
	| 'DRIVE_ACCESS_ERROR'
	| 'DATABASE_ERROR'
	| 'UPSTREAM_TIMEOUT'
	| 'SERVICE_UNAVAILABLE'
	| 'INTERNAL_ERROR';

/** All valid error codes for runtime validation. */
export const ERROR_CODES: readonly ErrorCode[] = [
	'VALIDATION_ERROR',
	'UNAUTHORIZED',
	'FORBIDDEN',
	'NOT_FOUND',
	'CONFLICT',
	'RATE_LIMITED',
	'SEARCH_QUERY_INVALID',
	'SEARCH_TIMEOUT',
	'SEARCH_INDEX_UNAVAILABLE',
	'EMBEDDING_SERVICE_ERROR',
	'DOCUMENT_AI_ERROR',
	'DRIVE_ACCESS_ERROR',
	'DATABASE_ERROR',
	'UPSTREAM_TIMEOUT',
	'SERVICE_UNAVAILABLE',
	'INTERNAL_ERROR',
] as const;

// ─── ErrorSeverity ─────────────────────────────────────────────────────────────
/** Severity classification for observability and alerting. */
export type ErrorSeverity = 'low' | 'medium' | 'high' | 'critical';

/** All valid error severities for runtime validation. */
export const ERROR_SEVERITIES: readonly ErrorSeverity[] = [
	'low',
	'medium',
	'high',
	'critical',
] as const;

// ─── ValidationErrorDetail ─────────────────────────────────────────────────────
/** Detail for a single field-level validation failure. */
export interface ValidationErrorDetail {
	/** Field path (dot-notation, e.g. "filters.fiscalYear"). */
	readonly field: string;
	/** Human-readable validation message. */
	readonly message: string;
	/** Machine-readable constraint code (e.g. "min", "required", "pattern"). */
	readonly constraint?: string;
	/** The rejected value (sanitized — never secrets). */
	readonly rejectedValue?: unknown;
}

// ─── ErrorResponse ─────────────────────────────────────────────────────────────
/**
 * Standardized error response returned by all Indexa Mini API endpoints.
 * Designed for frontend consumption, support triage, and observability correlation.
 */
export interface ErrorResponse {
	/** Machine-readable error code from the catalogue. */
	readonly errorCode: ErrorCode;
	/** User-safe message (never leaks internals). */
	readonly message: string;
	/** Distributed trace identifier for end-to-end request tracking. */
	readonly traceId: TraceId;
	/** Correlation identifier linking related operations. */
	readonly correlationId: CorrelationId;
	/** ISO 8601 timestamp when the error was generated. */
	readonly timestamp: ISODateTime;
	/** Error severity for alerting/observability. */
	readonly severity: ErrorSeverity;
	/** Field-level validation details (only for VALIDATION_ERROR). */
	readonly validationErrors?: readonly ValidationErrorDetail[];
	/** Optional retry hint in seconds (e.g. for RATE_LIMITED, UPSTREAM_TIMEOUT). */
	readonly retryAfterSeconds?: number;
}

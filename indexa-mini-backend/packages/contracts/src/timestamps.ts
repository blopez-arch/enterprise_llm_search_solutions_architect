/**
 * Timestamp types for consistent date/time representation across contracts.
 */

declare const __brand: unique symbol;

type Brand<T, B extends string> = T & { readonly [__brand]: B };

/** ISO 8601 date-time string (e.g. "2026-01-15T10:30:00.000Z"). */
export type ISODateTime = Brand<string, 'ISODateTime'>;

/** Common timestamp fields present on most domain entities. */
export interface Timestamps {
	readonly createdAt: ISODateTime;
	readonly updatedAt: ISODateTime;
}

/** Soft-deletable entity timestamps. */
export interface SoftDeletableTimestamps extends Timestamps {
	readonly deletedAt: ISODateTime | null;
}

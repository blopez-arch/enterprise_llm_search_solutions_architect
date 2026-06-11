/**
 * Common shared types used across multiple contract modules.
 */

import type { CorrelationId } from './ids.js';

/** Standard API response envelope wrapping any data payload. */
export interface ApiEnvelope<TData> {
	readonly data: TData;
	readonly correlationId: CorrelationId;
}

/** Standard API error response. */
export interface ApiErrorEnvelope {
	readonly error: {
		readonly code: string;
		readonly message: string;
		readonly details?: unknown;
	};
	readonly correlationId: CorrelationId;
}

/** Package identifier constant. */
export const INDEXA_CONTRACTS_PACKAGE = '@indexa/contracts' as const;

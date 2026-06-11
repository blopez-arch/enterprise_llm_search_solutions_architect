/**
 * Semantic query cache contracts for Indexa Mini.
 *
 * Cache validity depends on the normalized query, applied filters,
 * and the requesting user's role/access scope. Two users with different
 * permissions must never share cached results.
 */

import type { UserId, TenantId } from './ids.js';
import type { AccessRoleTag } from './access.js';
import type { SearchFilters } from './filters.js';

// ─── SemanticQueryCacheKey ─────────────────────────────────────────────────────
/**
 * Composite cache key ensuring query cache isolation per user/role context.
 * The backend hashes this structure to produce the actual cache lookup key.
 */
export interface SemanticQueryCacheKey {
	/** Normalized (lowercased, trimmed, stopwords removed) query string. */
	readonly normalizedQuery: string;
	/** Filters applied — different filters invalidate cache. */
	readonly filters: SearchFilters;
	/** Tenant scope. */
	readonly tenantId: TenantId;
	/** Requesting user (role-level isolation). */
	readonly userId: UserId;
	/** Effective access role at request time. */
	readonly accessRole: AccessRoleTag;
	/** Search mode used (semantic, lexical, hybrid). */
	readonly searchMode: string;
	/** topK requested — different page sizes produce different result sets. */
	readonly topK: number;
}

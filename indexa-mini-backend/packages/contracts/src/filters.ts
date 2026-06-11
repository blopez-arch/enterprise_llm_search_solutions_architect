/**
 * Search filter contracts for Indexa Mini.
 *
 * These filters power exact-match filtering in the Search API,
 * connecting frontend filter UI, PostgreSQL metadata, and
 * Vertex AI Vector Search pre/post-filtering.
 */

import type { DocumentCategory } from './metadata.js';
import type { AccessRoleTag } from './access.js';

// ─── SearchFilters ─────────────────────────────────────────────────────────────
/**
 * Filters the user can apply to narrow search results.
 * All fields are optional — omitted fields mean "no filter on this dimension".
 */
export interface SearchFilters {
	/** Filter by client RFC (exact match). */
	readonly rfc?: string;
	/** Filter by client razón social (partial/fuzzy match). */
	readonly razonSocial?: string;
	/** Filter by fiscal year. */
	readonly fiscalYear?: number;
	/** Filter by fiscal month (1-12). */
	readonly fiscalMonth?: number;
	/** Filter by fiscal quarter (1-4). */
	readonly fiscalQuarter?: number;
	/** Filter by document category. */
	readonly category?: DocumentCategory;
	/** Filter by multiple categories (OR). */
	readonly categories?: readonly DocumentCategory[];
	/** Filter by responsible area within the firm. */
	readonly areaResponsable?: string;
	/** Filter by folder/origin path (prefix match). */
	readonly carpeta?: string;
	/** Filter by MIME type (exact match). */
	readonly mimeType?: string;
	/** Filter by access role (enforces row-level security). */
	readonly accessRole?: AccessRoleTag;
	/** Filter by tags (AND — all must be present). */
	readonly tags?: readonly string[];
	/** Filter documents created/modified after this date (ISO 8601). */
	readonly dateFrom?: string;
	/** Filter documents created/modified before this date (ISO 8601). */
	readonly dateTo?: string;
}

// ─── AccessRoleTag ─────────────────────────────────────────────────────────────
/**
 * Official access roles aligned with PVTT-186.
 * These represent functional areas within the accounting firm.
 */
export type AccessRoleTag =
	| 'direccion'
	| 'it_ops'
	| 'operacion'
	| 'tesoreria'
	| 'contabilidad_fiscal'
	| 'nomina_imss'
	| 'legal_compliance'
	| 'superadmin';

/** All valid role tags for runtime validation. */
export const ACCESS_ROLE_TAGS: readonly AccessRoleTag[] = [
	'direccion',
	'it_ops',
	'operacion',
	'tesoreria',
	'contabilidad_fiscal',
	'nomina_imss',
	'legal_compliance',
	'superadmin',
] as const;

// ─── Access Level ──────────────────────────────────────────────────────────────
/** Granularity of access granted to a role. */
export type AccessLevel = 'full' | 'metadata_only' | 'snippets_only' | 'denied';

// ─── AccessAction ──────────────────────────────────────────────────────────────
/** Actions that can be performed on a document, used for policy evaluation. */
export type AccessAction = 'read' | 'write' | 'manage' | 'approve' | 'audit';

/** All valid access actions for runtime validation. */
export const ACCESS_ACTIONS: readonly AccessAction[] = [
	'read',
	'write',
	'manage',
	'approve',
	'audit',
] as const;

// ─── BusinessDomain ────────────────────────────────────────────────────────────
/** Functional business domain a document belongs to. */
export type BusinessDomain =
	| 'operacion'
	| 'tesoreria'
	| 'contabilidad_fiscal'
	| 'nomina_imss'
	| 'legal_compliance'
	| 'it_ops'
	| 'general';

/** All valid business domains for runtime validation. */
export const BUSINESS_DOMAINS: readonly BusinessDomain[] = [
	'operacion',
	'tesoreria',
	'contabilidad_fiscal',
	'nomina_imss',
	'legal_compliance',
	'it_ops',
	'general',
] as const;

// ─── SensitivityClassification ─────────────────────────────────────────────────
/** Sensitivity classification for access control enforcement. */
export type SensitivityClassification =
	| 'general'
	| 'confidential'
	| 'banking'
	| 'payroll'
	| 'legal_sensitive'
	| 'admin_only';

/** All valid sensitivity classifications for runtime validation. */
export const SENSITIVITY_CLASSIFICATIONS: readonly SensitivityClassification[] =
	[
		'general',
		'confidential',
		'banking',
		'payroll',
		'legal_sensitive',
		'admin_only',
	] as const;

// ─── DocumentAccessGrant ───────────────────────────────────────────────────────
/**
 * A single permission entry: which role has what level of access.
 */
export interface DocumentAccessGrant {
	/** The role receiving access. */
	readonly role: AccessRoleTag;
	/** Level of access granted. */
	readonly level: AccessLevel;
}

// ─── DocumentAccessPolicy ──────────────────────────────────────────────────────
/**
 * Access control policy for a document.
 * Phase 1 uses role-based access (no individual OAuth).
 * The Search API and frontend enforce these rules consistently.
 */
export interface DocumentAccessPolicy {
	/** Role tags that have access to this document. */
	readonly accessRoleTags: readonly AccessRoleTag[];
	/** Detailed grants per role (overrides accessRoleTags when present). */
	readonly grants?: readonly DocumentAccessGrant[];
	/** Whether the document is publicly accessible within the firm (all roles). */
	readonly isPublicInternal: boolean;
}

// ─── DocumentSecurityMetadata ──────────────────────────────────────────────────
/**
 * Minimum metadata required to evaluate the document access policy matrix.
 * Attached to indexed documents for runtime access control decisions.
 */
export interface DocumentSecurityMetadata {
	/** Functional business domain this document belongs to. */
	readonly businessDomain: BusinessDomain;
	/** Sensitivity classification for strict access control. */
	readonly sensitivityClassification: SensitivityClassification;
	/** Optional: specific document type for fine-grained rules. */
	readonly documentType?: string;
	/** Access policy version used when this document was classified. */
	readonly accessPolicyVersion?: string;
}

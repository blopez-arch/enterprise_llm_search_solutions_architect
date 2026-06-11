import type {
	AccessRoleTag,
	BusinessDomain,
	SensitivityClassification,
	AccessAction,
} from '@indexa/contracts';

/**
 * Metadata required to evaluate document access.
 * This is the minimum the policy service needs from any document.
 */
export interface DocumentAccessQuery {
	/** Business domain of the document. */
	readonly businessDomain: BusinessDomain;
	/** Sensitivity classification. */
	readonly sensitivityClassification: SensitivityClassification;
	/** Specific document type (optional, for fine-grained overrides). */
	readonly documentType?: string;
}

/**
 * Result of a policy evaluation.
 */
export interface DocumentAccessResult {
	/** Whether access is granted. */
	readonly allowed: boolean;
	/** Reason for the decision (useful for audit/logging). */
	readonly reason: string;
	/** The actions the user can perform if allowed. */
	readonly allowedActions: readonly AccessAction[];
}

/**
 * A single rule in the access matrix.
 */
export interface AccessMatrixRule {
	/** Roles that this rule grants access to. */
	readonly roles: readonly AccessRoleTag[];
	/** Business domains this rule applies to. */
	readonly domains: readonly BusinessDomain[];
	/** Sensitivity classifications this rule applies to (empty = all). */
	readonly classifications?: readonly SensitivityClassification[];
	/** Specific document types this rule applies to (empty = all in domain). */
	readonly documentTypes?: readonly string[];
	/** Actions granted by this rule. */
	readonly actions: readonly AccessAction[];
}

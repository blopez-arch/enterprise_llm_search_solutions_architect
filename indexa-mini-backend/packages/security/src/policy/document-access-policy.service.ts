import type { AccessAction, AccessRoleTag } from '@indexa/contracts';
import { Injectable, Logger } from '@nestjs/common';
import { DOCUMENT_ACCESS_MATRIX } from './document-access-matrix.js';
import type {
	AccessMatrixRule,
	DocumentAccessQuery,
	DocumentAccessResult,
} from './types.js';

/**
 * Central service for evaluating document access policy.
 *
 * All access decisions flow through this single point.
 * Default-deny: if no rule matches, only 'direccion' and 'superadmin' have access.
 */
@Injectable()
export class DocumentAccessPolicyService {
	private readonly logger = new Logger(DocumentAccessPolicyService.name);
	/**
	 * Evaluate whether a user with given roles can perform an action on a document.
	 */
	canAccess(
		userRoles: readonly AccessRoleTag[],
		document: DocumentAccessQuery,
		action: AccessAction,
	): DocumentAccessResult {
		this.logger.log('DocumentAccessPolicyService.canAccess.start', {
			userRoles,
			document,
			action,
		});
		// Privileged roles bypass all checks
		if (this.hasPrivilegedRole(userRoles)) {
			return {
				allowed: true,
				reason: 'Privileged role (direccion/superadmin) has full access',
				allowedActions: ['read', 'write', 'manage', 'approve', 'audit'],
			};
		}

		// Find matching rules for this document context
		const matchingRules = this.findMatchingRules(userRoles, document);

		if (matchingRules.length === 0) {
			return {
				allowed: false,
				reason: `No access rule matches for domain=${document.businessDomain}, classification=${document.sensitivityClassification}`,
				allowedActions: [],
			};
		}

		// Collect all allowed actions from matching rules
		const allowedActions = this.collectActions(matchingRules);

		if (allowedActions.includes(action)) {
			return {
				allowed: true,
				reason: `Access granted via policy rule for domain=${document.businessDomain}`,
				allowedActions,
			};
		}

		return {
			allowed: false,
			reason: `Action '${action}' not permitted. Allowed: ${allowedActions.join(', ')}`,
			allowedActions,
		};
	}

	/**
	 * Check if a user can read a document (most common check for Search filtering).
	 */
	canRead(
		userRoles: readonly AccessRoleTag[],
		document: DocumentAccessQuery,
	): boolean {
		return this.canAccess(userRoles, document, 'read').allowed;
	}

	/**
	 * Filter a list of documents, returning only those the user can read.
	 */
	filterAccessible<T extends DocumentAccessQuery>(
		userRoles: readonly AccessRoleTag[],
		documents: readonly T[],
	): T[] {
		if (this.hasPrivilegedRole(userRoles)) {
			return [...documents];
		}
		return documents.filter((doc) => this.canRead(userRoles, doc));
	}

	private hasPrivilegedRole(roles: readonly AccessRoleTag[]): boolean {
		const hasRole =
			roles.includes('direccion') || roles.includes('superadmin');
		if (hasRole) {
			this.logger.log('User has privileged role', { roles });
		}
		return hasRole;
	}

	private findMatchingRules(
		userRoles: readonly AccessRoleTag[],
		document: DocumentAccessQuery,
	): AccessMatrixRule[] {
		return DOCUMENT_ACCESS_MATRIX.filter((rule) => {
			// Role must match
			const roleMatch = rule.roles.some((r) => userRoles.includes(r));
			if (!roleMatch) return false;

			// Domain must match
			const domainMatch = rule.domains.includes(document.businessDomain);
			if (!domainMatch) return false;

			// Classification must match (if specified in rule)
			if (rule.classifications && rule.classifications.length > 0) {
				if (
					!rule.classifications.includes(
						document.sensitivityClassification,
					)
				) {
					return false;
				}
			}

			// Document type must match (if specified in rule)
			if (rule.documentTypes && rule.documentTypes.length > 0) {
				if (
					!document.documentType ||
					!rule.documentTypes.includes(document.documentType)
				) {
					return false;
				}
			}

			return true;
		});
	}

	private collectActions(rules: readonly AccessMatrixRule[]): AccessAction[] {
		const actionSet = new Set<AccessAction>();
		for (const rule of rules) {
			for (const action of rule.actions) {
				actionSet.add(action);
			}
		}
		return [...actionSet];
	}
}

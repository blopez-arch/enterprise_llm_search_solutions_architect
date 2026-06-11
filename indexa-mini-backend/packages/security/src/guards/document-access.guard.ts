import {
	CanActivate,
	ExecutionContext,
	ForbiddenException,
	Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AccessAction } from '@indexa/contracts';
import type { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';
import { DocumentAccessPolicyService } from '../policy/document-access-policy.service.js';
import type { DocumentAccessQuery } from '../policy/types.js';

export const DOCUMENT_ACCESS_ACTION_KEY = 'documentAccessAction';
export const DOCUMENT_METADATA_EXTRACTOR_KEY = 'documentMetadataExtractor';

/**
 * Type for a function that extracts document metadata from the request.
 * Controllers provide this via metadata to tell the guard how to find
 * the document context in the request.
 */
export type DocumentMetadataExtractor = (
	request: unknown,
) => DocumentAccessQuery | undefined;

/**
 * Guard that checks document-level access using the policy matrix.
 *
 * Usage:
 * @SetMetadata('documentAccessAction', 'read')
 * @SetMetadata('documentMetadataExtractor', (req) => req.body.documentMetadata)
 */
@Injectable()
export class DocumentAccessGuard implements CanActivate {
	constructor(
		private readonly reflector: Reflector,
		private readonly policyService: DocumentAccessPolicyService,
	) {}

	canActivate(context: ExecutionContext): boolean {
		const action = this.reflector.getAllAndOverride<
			AccessAction | undefined
		>(DOCUMENT_ACCESS_ACTION_KEY, [
			context.getHandler(),
			context.getClass(),
		]);

		// If no action metadata is set, this guard doesn't apply
		if (!action) {
			return true;
		}

		const extractor = this.reflector.getAllAndOverride<
			DocumentMetadataExtractor | undefined
		>(DOCUMENT_METADATA_EXTRACTOR_KEY, [
			context.getHandler(),
			context.getClass(),
		]);

		const request = context.switchToHttp().getRequest();
		const user: AuthenticatedUser | undefined = request.user;

		if (!user) {
			throw new ForbiddenException(
				'User context not available for document access check',
			);
		}

		// If no extractor is defined, we can't evaluate — fail closed
		if (!extractor) {
			throw new ForbiddenException(
				'Document metadata extractor not configured',
			);
		}

		const documentMetadata = extractor(request);

		// If metadata can't be extracted (e.g., document not found yet), let the controller handle it
		if (!documentMetadata) {
			return true;
		}

		const result = this.policyService.canAccess(
			user.roles,
			documentMetadata,
			action,
		);

		if (!result.allowed) {
			throw new ForbiddenException(result.reason);
		}

		return true;
	}
}

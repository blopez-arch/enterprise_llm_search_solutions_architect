export const INDEXA_SECURITY_PACKAGE = '@indexa/security' as const;

export type SecretStoragePolicy = 'secret-manager-only';

// Interfaces
export type { AuthenticatedUser } from './interfaces/index.js';
export type { TokenValidationStrategy } from './interfaces/index.js';
export { TOKEN_VALIDATION_STRATEGY } from './interfaces/index.js';

// Decorators
export { Roles, ROLES_KEY } from './decorators/index.js';
export { CurrentUser } from './decorators/index.js';
export {
	Public,
	IS_PUBLIC_KEY,
	OptionalAuth,
	IS_OPTIONAL_AUTH_KEY,
} from './decorators/index.js';

// Guards
export {
	AuthGuard,
	SESSION_COOKIE_NAME,
	SESSION_LOOKUP,
} from './guards/index.js';
export type { SessionLookupFn } from './guards/index.js';
export { RolesGuard } from './guards/index.js';
export {
	DocumentAccessGuard,
	DOCUMENT_ACCESS_ACTION_KEY,
	DOCUMENT_METADATA_EXTRACTOR_KEY,
} from './guards/index.js';
export type { DocumentMetadataExtractor } from './guards/index.js';

// Strategies
export { DevTokenStrategy } from './strategies/index.js';
export { GoogleTokenStrategy, GOOGLE_CLIENT_ID } from './strategies/index.js';
export type { GoogleIdentityPayload } from './strategies/index.js';

// Services
export {
	SessionService,
	SESSION_CONFIG,
	DEFAULT_SESSION_TTL_MS,
} from './services/index.js';
export type { SessionConfig, SessionCreationResult } from './services/index.js';

// Config
export { DomainAllowlist, ALLOWED_DOMAINS } from './config/index.js';

// Document Access Policy
export { DocumentAccessPolicyService } from './policy/index.js';
export { DOCUMENT_ACCESS_MATRIX } from './policy/index.js';
export type {
	DocumentAccessQuery,
	DocumentAccessResult,
	AccessMatrixRule,
} from './policy/index.js';

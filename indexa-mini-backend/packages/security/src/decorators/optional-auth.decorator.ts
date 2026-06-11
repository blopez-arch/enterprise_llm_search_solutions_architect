import { SetMetadata } from '@nestjs/common';

export const IS_OPTIONAL_AUTH_KEY = 'isOptionalAuth';

/**
 * Marks an endpoint as accepting authentication when present, without requiring it.
 * AuthGuard attaches request.user for valid credentials and otherwise allows
 * anonymous requests with no user context.
 */
export const OptionalAuth = () => SetMetadata(IS_OPTIONAL_AUTH_KEY, true);

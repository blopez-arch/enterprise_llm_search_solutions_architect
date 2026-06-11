import { randomUUID } from 'node:crypto';

export const INDEXA_OBSERVABILITY_PACKAGE = '@indexa/observability' as const;

export function createCorrelationId(): string {
	return randomUUID();
}

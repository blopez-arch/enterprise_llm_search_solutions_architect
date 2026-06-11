/**
 * Loads the active ChunkingRuleVersion from the database.
 */

import type { ChunkingConfig } from './chunking.service.js';

/** Minimal Prisma interface needed for config loading. */
export interface ChunkingConfigPrismaClient {
	chunkingRuleVersion: {
		findFirst(args: {
			where: Record<string, unknown>;
			orderBy: Record<string, string>;
		}): Promise<{
			chunkSizeTarget: number;
			overlapTarget: number;
			strategy: string;
			preserveHeadings: boolean;
			preserveTables: boolean;
			chunkingRuleVersionId: string;
		} | null>;
	};
}

/** Default chunking config when no rule version exists in DB. */
export const DEFAULT_CHUNKING_CONFIG: ChunkingConfig = {
	chunkSizeTarget: 1500,
	overlapTarget: 200,
	strategy: 'fixed-size',
	preserveHeadings: true,
	preserveTables: true,
	chunkingRuleVersionId: 'default',
};

/**
 * Load the enabled ChunkingRuleVersion from the database.
 * Returns the first enabled rule, or the default config if none found.
 */
export async function loadChunkingConfig(
	prisma: ChunkingConfigPrismaClient,
): Promise<ChunkingConfig> {
	const rule = await prisma.chunkingRuleVersion.findFirst({
		where: { enabled: true },
		orderBy: { version: 'desc' },
	});

	if (!rule) {
		return DEFAULT_CHUNKING_CONFIG;
	}

	return {
		chunkSizeTarget: rule.chunkSizeTarget,
		overlapTarget: rule.overlapTarget,
		strategy: rule.strategy,
		preserveHeadings: rule.preserveHeadings,
		preserveTables: rule.preserveTables,
		chunkingRuleVersionId: rule.chunkingRuleVersionId,
	};
}

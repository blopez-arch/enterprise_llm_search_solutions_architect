/**
 * Loads enriched ChunkContext from the database for vector index metadata.
 * Joins SemanticChunk → Document relations (sourceFile, client, fiscalPeriod,
 * documentCategory, accessGrants) to build the filterable metadata map.
 */

import type { ChunkContext } from './vector-index.service.js';

// ─── Prisma Interface ─────────────────────────────────────────────────────────

/**
 * Minimal Prisma subset for chunk context loading (mockeable).
 */
export interface ChunkContextPrismaClient {
	semanticChunk: {
		findMany(args: {
			where: { chunkId: { in: string[] }; status: string };
			select: {
				chunkId: true;
				documentId: true;
				document: {
					select: {
						documentId: true;
						sourceFile: { select: { driveFileId: true; path?: true } };
						client: { select: { clientId: true; rfc: true } } | boolean;
						fiscalPeriod: {
							select: { fiscalYear: true; fiscalMonth: true };
						} | boolean;
						documentCategory: { select: { code: true } } | boolean;
						accessGrants: {
							where: { status: string };
							select: { accessLevel: true };
						};
					};
				};
			};
		}): Promise<ChunkWithRelations[]>;
	};
}

// ─── Internal Types ───────────────────────────────────────────────────────────

interface ChunkWithRelations {
	chunkId: string;
	documentId: string;
	document: {
		documentId: string;
		sourceFile: { driveFileId: string; path?: string | null };
		client: { clientId: string; rfc: string } | null;
		fiscalPeriod: { fiscalYear: number; fiscalMonth: number } | null;
		documentCategory: { code: string } | null;
		accessGrants: { accessLevel: string }[];
	};
}

// ─── Loader ───────────────────────────────────────────────────────────────────

/**
 * Load ChunkContext for a list of chunk IDs.
 * Returns a Map<chunkId, ChunkContext> for efficient lookup during sync.
 *
 * Only loads active chunks (status = 'active').
 */
export async function loadChunkContexts(
	prisma: ChunkContextPrismaClient,
	chunkIds: string[],
): Promise<Map<string, ChunkContext>> {
	const contextMap = new Map<string, ChunkContext>();

	if (chunkIds.length === 0) {
		return contextMap;
	}

	const chunks = await prisma.semanticChunk.findMany({
		where: {
			chunkId: { in: chunkIds },
			status: 'active',
		},
		select: {
			chunkId: true,
			documentId: true,
			document: {
				select: {
					documentId: true,
					sourceFile: { select: { driveFileId: true } },
					client: { select: { clientId: true, rfc: true } },
					fiscalPeriod: { select: { fiscalYear: true, fiscalMonth: true } },
					documentCategory: { select: { code: true } },
					accessGrants: {
						where: { status: 'active' },
						select: { accessLevel: true },
					},
				},
			},
		},
	});

	for (const chunk of chunks) {
		const doc = chunk.document;
		const fiscalPeriod = doc.fiscalPeriod;

		const context: ChunkContext = {
			documentId: chunk.documentId,
			chunkId: chunk.chunkId,
			driveFileId: doc.sourceFile.driveFileId ?? undefined,
			clientId: doc.client?.clientId ?? undefined,
			rfc: doc.client?.rfc ?? undefined,
			year: fiscalPeriod?.fiscalYear ?? undefined,
			period: fiscalPeriod
				? `${fiscalPeriod.fiscalYear}-${String(fiscalPeriod.fiscalMonth).padStart(2, '0')}`
				: undefined,
			documentType: doc.documentCategory?.code ?? undefined,
			sourcePath: (doc.sourceFile as { path?: string | null }).path ?? undefined,
			accessRoleTags:
				doc.accessGrants.length > 0
					? doc.accessGrants.map((g) => g.accessLevel)
					: undefined,
		};

		contextMap.set(chunk.chunkId, context);
	}

	return contextMap;
}

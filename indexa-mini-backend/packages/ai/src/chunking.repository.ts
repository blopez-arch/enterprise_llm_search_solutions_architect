/**
 * Chunking repository — persists SemanticChunk rows via Prisma.
 * Idempotent: upserts by contentHash to avoid duplicates on re-runs.
 */

import type { ChunkingResult } from './chunking.service.js';

/** Minimal Prisma interface needed for chunking persistence. */
export interface ChunkingPrismaClient {
	semanticChunk: {
		findFirst(args: {
			where: Record<string, unknown>;
			select: Record<string, boolean>;
		}): Promise<{ chunkId: string } | null>;
		create(args: { data: Record<string, unknown> }): Promise<unknown>;
		deleteMany(args: {
			where: Record<string, unknown>;
		}): Promise<{ count: number }>;
	};
}

export interface ChunkPersistenceResult {
	readonly created: number;
	readonly skipped: number;
	readonly errors: readonly string[];
}

/**
 * Persist chunking results to the semantic_chunks table.
 * Uses contentHash + documentId for idempotent insert-or-skip.
 */
export async function persistChunks(
	prisma: ChunkingPrismaClient,
	result: ChunkingResult,
): Promise<ChunkPersistenceResult> {
	let created = 0;
	let skipped = 0;
	const errors: string[] = [];

	for (const chunk of result.chunks) {
		try {
			// Check if chunk already exists by contentHash within same document
			const existing = await prisma.semanticChunk.findFirst({
				where: {
					documentId: result.documentId,
					contentHash: chunk.contentHash,
				},
				select: { chunkId: true },
			});

			if (existing) {
				skipped++;
				continue;
			}

			await prisma.semanticChunk.create({
				data: {
					documentId: result.documentId,
					documentVersionId: result.documentVersionId,
					normalizedTextId: result.normalizedTextId,
					chunkingRuleVersionId: result.chunkingRuleVersionId,
					ordinal: chunk.ordinal,
					text: chunk.text,
					contentHash: chunk.contentHash,
					tokenCount: chunk.tokenCount,
					startOffset: chunk.startOffset,
					endOffset: chunk.endOffset,
					pageStart: chunk.pageStart,
					pageEnd: chunk.pageEnd,
					heading: chunk.heading,
					metadata: chunk.metadata,
					readyForEmbedding: chunk.readyForEmbedding,
					status: 'active',
				},
			});
			created++;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			errors.push(`Chunk ordinal ${chunk.ordinal}: ${message}`);
		}
	}

	return { created, skipped, errors };
}

/**
 * Delete existing chunks for a document before re-chunking.
 * Use when chunking rules change and full re-processing is needed.
 */
export async function deleteChunksForDocument(
	prisma: ChunkingPrismaClient,
	documentId: string,
): Promise<number> {
	const result = await prisma.semanticChunk.deleteMany({
		where: { documentId },
	});
	return result.count;
}

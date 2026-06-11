import type {
	EmbeddingConfig,
	EmbeddingResult,
	VectorIndexPrismaClient,
	VertexEmbeddingClientInterface,
} from '@indexa/ai';
import { DatabaseModule, DatabaseService } from '@indexa/database';
import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
@Module({
	imports: [DatabaseModule],
})
class IndexingWorkerModule {}

type FindActiveEntryFn = (
	prisma: VectorIndexPrismaClient,
	chunkId: string,
	vectorIndexId: string,
	contentHash?: string,
) => Promise<unknown>;

interface CachedChunkRow {
	readonly chunkId: string;
	readonly documentId: string;
	readonly contentHash: string | null;
	readonly text: string;
}

type CachedEmbeddingPrismaClient = VectorIndexPrismaClient & {
	semanticChunk: {
		findMany(args: {
			where: Record<string, unknown>;
			select: Record<string, boolean>;
		}): Promise<CachedChunkRow[]>;
	};
};

interface IndexableEmbeddingMetrics {
	readonly generatedEmbeddings: number;
	readonly cachedEmbeddings: number;
	readonly indexableFromGenerated: number;
	readonly indexableFromCache: number;
	readonly alreadyIndexed: number;
}

async function prepareIndexableEmbeddingResults(params: {
	readonly prisma: CachedEmbeddingPrismaClient;
	readonly embeddingClient: VertexEmbeddingClientInterface;
	readonly embeddingConfig: EmbeddingConfig;
	readonly embeddingResults: EmbeddingResult[];
	readonly vectorIndexId: string;
	readonly findActiveEntry: FindActiveEntryFn;
	readonly logger: Logger;
	readonly correlationId: string;
}): Promise<{
	readonly results: EmbeddingResult[];
	readonly metrics: IndexableEmbeddingMetrics;
}> {
	const generatedEmbeddings = params.embeddingResults.filter(
		(result) => result.status === 'generated',
	).length;
	const cachedResults = params.embeddingResults.filter(
		(result) => result.status === 'cached',
	);
	const generatedWithVectors = params.embeddingResults.filter(
		(result) =>
			result.status === 'generated' && result.embedding.length > 0,
	);
	const indexableResults: EmbeddingResult[] = [...generatedWithVectors];
	const cachedNeedingVector: EmbeddingResult[] = [];
	let alreadyIndexed = 0;

	for (const result of cachedResults) {
		const existing = await params.findActiveEntry(
			params.prisma,
			result.chunkId,
			params.vectorIndexId,
			result.contentHash,
		);

		if (existing) {
			alreadyIndexed++;
			continue;
		}

		if (result.embedding.length > 0) {
			indexableResults.push(result);
			continue;
		}

		cachedNeedingVector.push(result);
	}

	const rehydratedCached = await rehydrateCachedEmbeddingVectors({
		prisma: params.prisma,
		embeddingClient: params.embeddingClient,
		embeddingConfig: params.embeddingConfig,
		cachedResults: cachedNeedingVector,
		logger: params.logger,
		correlationId: params.correlationId,
	});
	indexableResults.push(...rehydratedCached);

	return {
		results: indexableResults,
		metrics: {
			generatedEmbeddings,
			cachedEmbeddings: cachedResults.length,
			indexableFromGenerated: generatedWithVectors.length,
			indexableFromCache: indexableResults.filter(
				(result) => result.status === 'cached',
			).length,
			alreadyIndexed,
		},
	};
}

async function rehydrateCachedEmbeddingVectors(params: {
	readonly prisma: CachedEmbeddingPrismaClient;
	readonly embeddingClient: VertexEmbeddingClientInterface;
	readonly embeddingConfig: EmbeddingConfig;
	readonly cachedResults: EmbeddingResult[];
	readonly logger: Logger;
	readonly correlationId: string;
}): Promise<EmbeddingResult[]> {
	if (params.cachedResults.length === 0) {
		return [];
	}

	const chunkRows = await params.prisma.semanticChunk.findMany({
		where: {
			chunkId: {
				in: params.cachedResults.map((result) => result.chunkId),
			},
			status: 'active',
		},
		select: {
			chunkId: true,
			documentId: true,
			contentHash: true,
			text: true,
		},
	});
	const chunksById = new Map(
		chunkRows.map((chunk) => [chunk.chunkId, chunk]),
	);
	const items = params.cachedResults
		.map((result) => ({ result, chunk: chunksById.get(result.chunkId) }))
		.filter(
			(
				item,
			): item is { result: EmbeddingResult; chunk: CachedChunkRow } => {
				if (item.chunk) return true;
				params.logger.warn(
					`[${params.correlationId}] Missing source chunk for cached embedding rehydrate: chunkId=${item.result.chunkId}`,
				);
				return false;
			},
		);

	const rehydrated: EmbeddingResult[] = [];
	for (const batch of chunkArray(items, params.embeddingConfig.batchSize)) {
		let embeddings: number[][];
		try {
			const response = await params.embeddingClient.generateEmbeddings({
				texts: batch.map((item) => item.chunk.text),
				model: params.embeddingConfig.model,
				dimensions: params.embeddingConfig.dimensions,
			});
			embeddings = response.embeddings;
		} catch (error) {
			const message =
				error instanceof Error ? error.message : String(error);
			params.logger.warn(
				`[${params.correlationId}] Failed to rehydrate cached embeddings: ${message}`,
			);
			continue;
		}

		for (let i = 0; i < batch.length; i++) {
			const { result, chunk } = batch[i];
			const embedding = embeddings[i];
			if (!embedding) {
				params.logger.warn(
					`[${params.correlationId}] Cached embedding rehydrate returned no vector: chunkId=${result.chunkId}`,
				);
				continue;
			}
			if (embedding.length !== params.embeddingConfig.dimensions) {
				params.logger.warn(
					`[${params.correlationId}] Cached embedding rehydrate dimension mismatch: chunkId=${result.chunkId}, expected=${params.embeddingConfig.dimensions}, got=${embedding.length}`,
				);
				continue;
			}

			rehydrated.push({
				...result,
				documentId: chunk.documentId,
				contentHash: chunk.contentHash ?? result.contentHash,
				embedding,
			});
		}
	}

	return rehydrated;
}

function chunkArray<T>(items: T[], size: number): T[][] {
	const chunks: T[][] = [];
	for (let i = 0; i < items.length; i += size) {
		chunks.push(items.slice(i, i + size));
	}
	return chunks;
}

async function bootstrap(): Promise<void> {
	const app = await NestFactory.createApplicationContext(
		IndexingWorkerModule,
		{
			logger: ['log', 'warn', 'error'],
		},
	);
	const logger = new Logger('IndexingWorker');
	const correlationId = randomUUID();

	try {
		const {
			loadEmbeddingConfig,
			createVertexEmbeddingClient,
			generateEmbeddings,
			loadVectorIndexConfig,
			createVectorSearchClient,
			syncToVectorIndex,
			loadChunkContexts,
			resolveVectorIndex,
			findActiveEntry,
		} = await import('@indexa/ai');

		// Load configurations
		const embeddingConfig = loadEmbeddingConfig();
		const vectorIndexConfig = loadVectorIndexConfig();

		// Create clients
		const embeddingClient = createVertexEmbeddingClient(embeddingConfig);
		const vectorSearchClient = createVectorSearchClient(vectorIndexConfig);

		logger.log(
			`[${correlationId}] Starting indexing pipeline: ` +
				`model=${embeddingConfig.model}, dim=${embeddingConfig.dimensions}, ` +
				`index=${vectorIndexConfig.indexId}, batch=${vectorIndexConfig.batchSize}`,
		);

		// Resolve DatabaseService via NestJS DI
		const db = app.get(DatabaseService);
		const prisma = db.client as any;

		const vectorIndexId = await resolveVectorIndex(
			prisma,
			vectorIndexConfig.indexResourceName,
		);
		if (!vectorIndexId) {
			throw new Error(
				`VectorIndex not found for indexName="${vectorIndexConfig.indexResourceName}". Ensure a matching record exists in the vector_indexes table.`,
			);
		}

		// Step 1: Generate embeddings (PVTT-222)
		const embeddingResult = await generateEmbeddings({
			prisma,
			client: embeddingClient,
			config: embeddingConfig,
			vectorIndexId,
			logger: {
				info: (msg, meta) =>
					logger.log(meta ? `${msg} ${JSON.stringify(meta)}` : msg),
				warn: (msg, meta) =>
					logger.warn(meta ? `${msg} ${JSON.stringify(meta)}` : msg),
				error: (msg, meta) =>
					logger.error(meta ? `${msg} ${JSON.stringify(meta)}` : msg),
			},
		});

		logger.log(
			`[${correlationId}] Embeddings: ${embeddingResult.metrics.generated} generated, ` +
				`${embeddingResult.metrics.cacheHits} cached, ${embeddingResult.metrics.failed} failed`,
		);

		// Step 2: Prepare generated and cached embeddings for indexing
		const indexableEmbeddings = await prepareIndexableEmbeddingResults({
			prisma: prisma as CachedEmbeddingPrismaClient,
			embeddingClient,
			embeddingConfig,
			embeddingResults: embeddingResult.results,
			vectorIndexId,
			findActiveEntry,
			logger,
			correlationId,
		});

		// Step 3: Load chunk contexts for metadata enrichment
		const chunkIds = Array.from(
			new Set(
				indexableEmbeddings.results.map((result) => result.chunkId),
			),
		);
		const chunkContexts = await loadChunkContexts(prisma as any, chunkIds);
		const missingContext = chunkIds.length - chunkContexts.size;

		logger.log(
			`[${correlationId}] Indexable embeddings ${JSON.stringify({
				...indexableEmbeddings.metrics,
				missingContext,
			})}`,
		);
		logger.log(
			`[${correlationId}] Loaded ${chunkContexts.size} chunk contexts for ${chunkIds.length} indexable chunks`,
		);

		// Step 4: Sync to Vector Search (PVTT-221)
		const syncResult = await syncToVectorIndex(
			{
				prisma,
				vectorSearchClient,
				config: vectorIndexConfig,
				correlationId,
				logger: {
					info: (msg, meta) =>
						logger.log(
							meta ? `${msg} ${JSON.stringify(meta)}` : msg,
						),
					warn: (msg, meta) =>
						logger.warn(
							meta ? `${msg} ${JSON.stringify(meta)}` : msg,
						),
					error: (msg, meta) =>
						logger.error(
							meta ? `${msg} ${JSON.stringify(meta)}` : msg,
						),
				},
			},
			indexableEmbeddings.results,
			chunkContexts,
			embeddingResult.metrics,
		);

		logger.log(
			`[${correlationId}] Vector sync: ${syncResult.indexed} indexed, ` +
				`${syncResult.skippedAlreadyIndexed} skipped, ${syncResult.staleMarked} stale, ` +
				`${syncResult.removed} removed, ${syncResult.failed} failed, ` +
				`duration=${syncResult.durationMs}ms`,
		);

		logger.log(`[${correlationId}] Indexing worker finished successfully.`);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		logger.error(`[${correlationId}] Indexing worker failed: ${message}`);
		await app.close();
		process.exit(1);
	}

	await app.close();
}

void bootstrap();

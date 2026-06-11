import { DatabaseService } from '@indexa/database';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { ProcessingWorkerModule } from './processing-worker.module.js';

/**
 * One-shot Cloud Run Job: processes discovered SourceFiles through the
 * extraction → normalization → chunking pipeline, producing SemanticChunk
 * records ready for embedding by the indexing worker.
 */
async function bootstrap(): Promise<void> {
	const app = await NestFactory.createApplicationContext(
		ProcessingWorkerModule,
		{ logger: ['log', 'warn', 'error'] },
	);
	const logger = new Logger('ProcessingWorker');
	const correlationId = randomUUID();

	try {
		const {
			ExtractionService,
			runPipeline,
			loadChunkingConfig,
			persistChunks,
		} = await import('@indexa/ai');
		const { DriveContentProvider } = await import('@indexa/drive');

		const db = app.get(DatabaseService);
		const prisma = db.client as any;

		logger.log(`[${correlationId}] Starting processing pipeline`);

		// Load chunking config from DB (or defaults)
		const chunkingConfig = await loadChunkingConfig(prisma);

		// Create Drive content provider
		const contentProvider = new DriveContentProvider();

		// Create extraction service
		const extractionService = new ExtractionService({
			documentAi: {
				projectId: process.env.GCP_PROJECT_ID ?? '',
				location: process.env.DOCUMENT_AI_LOCATION ?? 'us',
				ocrProcessorId: process.env.DOCUMENT_AI_OCR_PROCESSOR_ID ?? '',
				layoutProcessorId:
					process.env.DOCUMENT_AI_LAYOUT_PROCESSOR_ID ?? '',
			},
		});

		// Find SourceFiles that need processing:
		// - Not a folder
		// - No associated Document record yet OR document has status 'discovered'
		const batchSize = Number(process.env.PROCESSING_BATCH_SIZE) || 50;
		const sourceFiles = await prisma.sourceFile.findMany({
			where: {
				isFolder: false,
				OR: [
					{ documents: { none: {} } },
					{ documents: { some: { currentStatus: 'discovered' } } },
				],
			},
			select: {
				sourceFileId: true,
				tenantId: true,
				driveFileId: true,
				name: true,
				mimeType: true,
				path: true,
				modifiedTime: true,
				sizeBytes: true,
				webViewLink: true,
				documents: {
					select: {
						documentId: true,
						currentStatus: true,
						currentVersionId: true,
					},
				},
			},
			take: batchSize,
		});

		logger.log(
			`[${correlationId}] Found ${sourceFiles.length} files to process`,
		);

		let processed = 0;
		let chunked = 0;
		let failed = 0;
		let skipped = 0;

		for (const sf of sourceFiles) {
			try {
				// Step 1: Extract text from file
				const extracted = await extractionService.extract(
					{
						driveFileId: sf.driveFileId,
						fileName: sf.name,
						mimeType: sf.mimeType,
						sourcePath: sf.path ?? '',
						webViewLink: sf.webViewLink ?? undefined,
						modifiedTime: sf.modifiedTime?.toISOString(),
						size: sf.sizeBytes?.toString(),
					},
					contentProvider,
				);

				if (
					extracted.extractionStatus !== 'extracted' ||
					!extracted.text
				) {
					skipped++;
					logger.warn(
						`[${correlationId}] Skipping ${sf.name}: ${extracted.extractionStatus}`,
					);
					continue;
				}

				// Step 2: Create or find Document + DocumentVersion
				let document = sf.documents?.[0];
				if (!document) {
					document = await prisma.document.create({
						data: {
							tenantId: sf.tenantId,
							sourceFileId: sf.sourceFileId,
							title: sf.name,
							currentStatus: 'processing',
						},
						select: { documentId: true, currentStatus: true },
					});
				} else {
					await prisma.document.update({
						where: { documentId: document.documentId },
						data: { currentStatus: 'processing' },
					});
				}

				// Create DocumentVersion
				const docVersion = await prisma.documentVersion.create({
					data: {
						documentId: document.documentId,
						modifiedTime: sf.modifiedTime,
						fileSizeBytes: sf.sizeBytes,
						versionNumber: 1,
						isCurrent: true,
					},
					select: { documentVersionId: true },
				});

				// Step 3: Run normalization + chunking pipeline
				const pipelineResult = runPipeline({
					documentId: document.documentId,
					documentVersionId: docVersion.documentVersionId,
					extractionRunId: correlationId,
					rawText: extracted.text,
					chunkingConfig,
					metadata: {
						title: sf.name,
						sourcePath: sf.path ?? undefined,
						mimeType: sf.mimeType,
					},
				});

				if (
					pipelineResult.chunking.status !== 'completed' ||
					!pipelineResult.chunking.data
				) {
					failed++;
					logger.warn(
						`[${correlationId}] Chunking failed for ${sf.name}: ${pipelineResult.chunking.error}`,
					);
					continue;
				}

				// Override non-UUID fields with null (they're optional FKs)
				const chunkingData = {
					...pipelineResult.chunking.data,
					normalizedTextId: null,
					chunkingRuleVersionId: null,
				};

				// Step 4: Persist chunks
				const persistResult = await persistChunks(
					prisma,
					chunkingData as any,
				);

				if (persistResult.created > 0) {
					// Update document status to ready only if chunks persisted
					await prisma.document.update({
						where: { documentId: document.documentId },
						data: {
							currentStatus: 'ready',
							isSearchable: true,
							sensitivity: 'general',
						},
					});
				}

				processed++;
				chunked += persistResult.created;

				if (persistResult.errors.length > 0) {
					logger.warn(
						`[${correlationId}] ${sf.name}: ${persistResult.errors.length} chunk persistence errors: ${persistResult.errors[0]}`,
					);
				}
			} catch (error) {
				failed++;
				const msg =
					error instanceof Error ? error.message : String(error);
				logger.error(
					`[${correlationId}] Failed to process ${sf.name}: ${msg}`,
				);
			}
		}

		logger.log(
			`[${correlationId}] Processing complete: ${processed} processed, ` +
				`${chunked} chunks created, ${skipped} skipped, ${failed} failed`,
		);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		logger.error(`[${correlationId}] Processing worker failed: ${message}`);
		await app.close();
		process.exit(1);
	}

	await app.close();
}

void bootstrap();

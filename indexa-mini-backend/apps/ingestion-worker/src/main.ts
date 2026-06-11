import { DatabaseService } from '@indexa/database';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import 'dotenv/config';
import { IngestionWorkerModule } from './ingestion-worker.module.js';
import { IngestionService } from './ingestion.service.js';

/**
 * One-shot Cloud Run Job: discovers files from the configured Shared Drive
 * and upserts SourceFile records in the database.
 */
async function bootstrap(): Promise<void> {
	const app = await NestFactory.createApplicationContext(
		IngestionWorkerModule,
		{ logger: ['log', 'warn', 'error'] },
	);
	const logger = new Logger('IngestionWorker');

	try {
		const db = app.get(DatabaseService);

		// Resolve the target SharedDrive from environment or default seed
		const driveId = process.env.SHARED_DRIVE_ID ?? '0AJz8qxz4CqI6Uk9PVA';
		const sharedDrive = await db.client.sharedDrive.findFirst({
			where: { driveId, enabled: true },
			select: { sharedDriveId: true, tenantId: true },
		});

		if (!sharedDrive) {
			logger.error(`No enabled SharedDrive found for driveId=${driveId}`);
			process.exitCode = 1;
			return;
		}

		const service = app.get(IngestionService);
		await service.run({
			driveId,
			sharedDriveId: sharedDrive.sharedDriveId,
			tenantId: sharedDrive.tenantId,
			pageSize: Number(process.env.PAGE_SIZE) || 100,
		});
	} catch (error) {
		logger.error('Fatal error in ingestion worker', error);
		process.exitCode = 1;
	} finally {
		await app.close();
	}
}

void bootstrap();

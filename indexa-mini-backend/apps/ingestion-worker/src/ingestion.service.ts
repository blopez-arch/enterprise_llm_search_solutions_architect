import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '@indexa/database';
import {
	DriveDiscoveryClient,
	type DriveFileMetadata,
	type IDriveDiscoveryClient,
} from '@indexa/drive';
import { createCorrelationId } from '@indexa/observability';
import { SourceFileRepository } from './source-file.repository.js';
import { IngestionRunRepository } from './ingestion-run.repository.js';
import type { IngestionCounters, IngestionWorkerConfig } from './types.js';

@Injectable()
export class IngestionService {
	private readonly logger = new Logger(IngestionService.name);

	constructor(
		private readonly db: DatabaseService,
		private readonly sourceFileRepo: SourceFileRepository,
		private readonly runRepo: IngestionRunRepository,
	) {}

	/**
	 * Run the full ingestion cycle for a SharedDrive.
	 * Returns the correlationId for tracing.
	 */
	async run(
		config: IngestionWorkerConfig,
		driveClient?: IDriveDiscoveryClient,
	): Promise<string> {
		const correlationId = createCorrelationId();
		const { driveId, sharedDriveId, tenantId, pageSize } = config;

		this.logger.log({
			message: 'job.started',
			correlationId,
			driveId,
			sharedDriveId,
		});

		const ingestionRunId = await this.runRepo.create(
			sharedDriveId,
			tenantId,
			correlationId,
		);
		await this.runRepo.start(ingestionRunId);

		const counters: IngestionCounters = {
			discovered: 0,
			created: 0,
			updated: 0,
			unchanged: 0,
			failed: 0,
		};

		const client = driveClient ?? new DriveDiscoveryClient();

		try {
			const fileIterator = client.discoverFiles({
				driveId,
				pageSize: pageSize ?? 100,
			});

			for await (const batch of fileIterator) {
				for (const file of batch) {
					counters.discovered++;
					await this.processFile(
						file,
						sharedDriveId,
						tenantId,
						ingestionRunId,
						counters,
						correlationId,
					);
				}
			}

			await this.runRepo.complete(ingestionRunId, counters);

			this.logger.log({
				message: 'job.finished',
				correlationId,
				counters,
			});
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			await this.runRepo.fail(ingestionRunId, counters, errorMessage);

			this.logger.error({
				message: 'job.failed',
				correlationId,
				error: errorMessage,
				counters,
			});

			throw error;
		}

		return correlationId;
	}

	private async processFile(
		file: DriveFileMetadata,
		sharedDriveId: string,
		tenantId: string,
		ingestionRunId: string,
		counters: IngestionCounters,
		correlationId: string,
	): Promise<void> {
		try {
			const outcome = await this.sourceFileRepo.upsert(
				file,
				sharedDriveId,
				tenantId,
			);
			counters[outcome]++;
		} catch (error) {
			counters.failed++;
			const errorMessage =
				error instanceof Error ? error.message : String(error);

			this.logger.warn({
				message: 'file.failed',
				correlationId,
				driveFileId: file.id,
				fileName: file.name,
				error: errorMessage,
			});

			await this.runRepo.recordFileError(
				ingestionRunId,
				file.id,
				file.name,
				'UPSERT_ERROR',
				errorMessage,
			);
		}
	}
}

import { Injectable } from '@nestjs/common';
import { DatabaseService, RunStatus } from '@indexa/database';
import type { IngestionCounters } from './types.js';

@Injectable()
export class IngestionRunRepository {
	constructor(private readonly db: DatabaseService) {}

	/** Create a new IngestionRun in pending state. */
	async create(
		sharedDriveId: string,
		tenantId: string,
		correlationId: string,
	): Promise<string> {
		const run = await this.db.client.ingestionRun.create({
			data: {
				sharedDriveId,
				tenantId,
				correlationId,
				status: RunStatus.pending,
			},
		});
		return run.ingestionRunId;
	}

	/** Mark the run as started (running). */
	async start(ingestionRunId: string): Promise<void> {
		await this.db.client.ingestionRun.update({
			where: { ingestionRunId },
			data: { status: RunStatus.running, startedAt: new Date() },
		});
	}

	/** Mark the run as completed with final counters. */
	async complete(
		ingestionRunId: string,
		counters: IngestionCounters,
	): Promise<void> {
		await this.db.client.ingestionRun.update({
			where: { ingestionRunId },
			data: {
				status: RunStatus.completed,
				finishedAt: new Date(),
				...counters,
			},
		});
	}

	/** Mark the run as failed with error summary. */
	async fail(
		ingestionRunId: string,
		counters: IngestionCounters,
		errorSummary: string,
	): Promise<void> {
		await this.db.client.ingestionRun.update({
			where: { ingestionRunId },
			data: {
				status: RunStatus.failed,
				finishedAt: new Date(),
				errorSummary,
				...counters,
			},
		});
	}

	/** Record a per-file error. */
	async recordFileError(
		ingestionRunId: string,
		driveFileId: string | null,
		fileName: string | null,
		errorCode: string,
		message: string,
	): Promise<void> {
		await this.db.client.ingestionFileError.create({
			data: {
				ingestionRunId,
				driveFileId,
				fileName,
				errorCode,
				message,
			},
		});
	}
}

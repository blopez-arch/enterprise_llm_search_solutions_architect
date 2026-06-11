import { Module } from '@nestjs/common';
import { DatabaseModule } from '@indexa/database';
import { IngestionService } from './ingestion.service.js';
import { SourceFileRepository } from './source-file.repository.js';
import { IngestionRunRepository } from './ingestion-run.repository.js';

@Module({
	imports: [DatabaseModule],
	providers: [IngestionService, SourceFileRepository, IngestionRunRepository],
	exports: [IngestionService],
})
export class IngestionWorkerModule {}

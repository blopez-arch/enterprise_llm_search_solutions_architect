import { Module } from '@nestjs/common';
import { DatabaseModule } from '@indexa/database';

@Module({
	imports: [DatabaseModule],
})
export class ProcessingWorkerModule {}

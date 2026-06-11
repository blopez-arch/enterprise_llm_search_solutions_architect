import { DatabaseModule } from '@indexa/database';
import { DocumentAccessPolicyService } from '@indexa/security';
import { Module } from '@nestjs/common';
import { MetadataService } from './relevance/metadata.service';
import { RecencyService } from './relevance/recency.service';
import { RerankerService } from './relevance/reranker.service';
import { RrfService } from './relevance/rrf.service';
import { ScoringService } from './relevance/scoring.service';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

@Module({
	imports: [DatabaseModule],
	controllers: [SearchController],
	providers: [
		DocumentAccessPolicyService,
		SearchService,
		ScoringService,
		RrfService,
		MetadataService,
		RecencyService,
		RerankerService,
	],
	exports: [SearchService],
})
export class SearchModule {}

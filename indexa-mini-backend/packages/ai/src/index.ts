export const INDEXA_AI_PACKAGE = '@indexa/ai' as const;

export type AiProvider = 'vertex-ai';

// Embedding
export {
	loadEmbeddingConfig,
	type EmbeddingConfig,
} from './embedding.config.js';
export {
	VertexEmbeddingClient,
	createVertexEmbeddingClient,
	withRetry,
	isRetryableError,
	EmbeddingClientError,
	type VertexEmbeddingClientInterface,
	type EmbeddingRequest,
	type EmbeddingResponse,
} from './vertex-embedding-client.js';
export {
	computeCacheKey,
	fetchReadyChunks,
	fetchReadyChunksForVectorIndex,
	lookupCacheEntry,
	createCacheEntry,
	invalidateCacheEntry,
	persistChunkEmbeddingMetadata,
	findExistingEmbedding,
	createBatchRun,
	finalizeBatchRun,
	resolveEmbeddingModelId,
	type EmbeddingPrismaClient,
	type ReadyChunkRow,
	type ReadyChunkSelectionMetrics,
	type ReadyChunkSelectionResult,
	type ReadyChunkVectorIndexPrismaClient,
	type CacheEntryRow,
} from './embedding.repository.js';
export {
	generateEmbeddings,
	type EmbeddingResult,
	type EmbeddingResultStatus,
	type EmbeddingBatchResult,
	type EmbeddingBatchMetrics,
	type EmbeddingServiceDeps,
} from './embedding.service.js';

// Chunking
export {
	chunkDocument,
	splitText,
	computeContentHash,
	estimateTokenCount,
	type ChunkingConfig,
	type ChunkingInput,
	type ChunkingResult,
	type ChunkOutput,
	type DocumentEnrichmentMetadata,
} from './chunking.service.js';
export {
	persistChunks,
	deleteChunksForDocument,
	type ChunkPersistenceResult,
	type ChunkingPrismaClient,
} from './chunking.repository.js';
export {
	loadChunkingConfig,
	DEFAULT_CHUNKING_CONFIG,
	type ChunkingConfigPrismaClient,
} from './chunking.config.js';

// Normalization
export {
	normalizeText,
	computeHash,
	detectLanguage,
	type NormalizationInput,
	type NormalizationResult,
	type NormalizationWarning,
} from './normalization.service.js';
export {
	persistNormalization,
	type NormalizationPrismaClient,
	type PersistNormalizationInput,
	type PersistNormalizationOutput,
} from './normalization.repository.js';

// Pipeline
export {
	runPipeline,
	type PipelineInput,
	type PipelineResult,
	type PipelineStageResult,
	type PipelineStageStatus,
} from './document-pipeline.service.js';

// Extraction
export {
	resolveExtractionMethod,
	isSupportedMimeType,
	type ExtractionResolverConfig,
} from './extraction-resolver.js';
export {
	DocumentAiClient,
	createDocumentAiConfigFromEnv,
	type DocumentAiConfig,
	type DocumentAiProcessRequest,
	type DocumentAiResult,
} from './document-ai-client.js';
export {
	ExtractionService,
	type ExtractionInput,
	type ContentProvider,
	type ExtractionServiceConfig,
} from './extraction.service.js';
export {
	parseLocally,
	canParseLocally,
	type ParseResult,
} from './local-parsers.js';

// Vector Index / Sync (PVTT-221)
export {
	loadVectorIndexConfig,
	type VectorIndexConfig,
} from './vector-index.config.js';
export {
	VectorSearchClient,
	createVectorSearchClient,
	VectorSearchClientError,
	type VectorSearchClientInterface,
	type Datapoint,
	type Restrict,
	type NumericRestrict,
	type UpsertDatapointsRequest,
	type RemoveDatapointsRequest,
} from './vector-search-client.js';
export {
	resolveVectorIndex,
	buildActiveEntryWhere,
	findActiveEntry,
	createPendingEntry,
	markEntryIndexed,
	markEntryFailed,
	markEntriesStale,
	markEntryRemoved,
	findRemovableEntries,
	findStaleEntries,
	createIndexingRun,
	finalizeIndexingRun,
	type VectorIndexPrismaClient,
	type VectorIndexEntryRow,
} from './vector-index.repository.js';
export {
	syncToVectorIndex,
	removeStaleDatapoints,
	buildDatapointRestricts,
	type VectorSyncDeps,
	type VectorSyncResult,
	type ChunkContext,
} from './vector-index.service.js';
export {
	loadChunkContexts,
	type ChunkContextPrismaClient,
} from './chunk-context.loader.js';

export { lexicalSearch } from './lexical-search.service.js';
export {
	LexicalSearchInputError,
	type LexicalSearchCandidate,
	type LexicalSearchErrorCode,
	type LexicalSearchFilters,
	type LexicalSearchInput,
	type LexicalSearchPrismaClient,
} from './lexical-search.types.js';
export { loadSemanticSearchConfig } from './semantic-search.config.js';
export {
	createSemanticVectorSearchClient,
	VertexSemanticVectorSearchClient,
} from './semantic-search-client.js';
export {
	buildSemanticSearchRestricts,
	normalizeSemanticSearchInput,
	normalizeSemanticVectorNeighbors,
	semanticSearch,
	type SemanticSearchDeps,
	type SemanticSearchRestricts,
} from './semantic-search.service.js';
export {
	SemanticSearchInputError,
	type SemanticSearchCandidate,
	type SemanticSearchConfig,
	type SemanticSearchErrorCode,
	type SemanticSearchFilters,
	type SemanticSearchInput,
	type SemanticSearchLogger,
	type SemanticSearchMetadata,
	type SemanticSearchResult,
	type SemanticVectorNeighbor,
	type SemanticVectorSearchClient,
	type SemanticVectorSearchRequest,
} from './semantic-search.types.js';

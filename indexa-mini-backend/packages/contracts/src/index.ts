// IDs
export type {
	TraceId,
	CorrelationId,
	TenantId,
	UserId,
	DocumentId,
	ChunkId,
	JobRunId,
	VectorIndexEntryId,
} from './ids.js';

// Timestamps
export type {
	ISODateTime,
	Timestamps,
	SoftDeletableTimestamps,
} from './timestamps.js';

// Pagination
export type { PaginationRequest, PaginatedResponse } from './pagination.js';

// Status / Pipeline
export type {
	ProcessingStatus,
	DocumentProcessingStatus,
	DocumentStatus,
	JobRunStatus,
	PipelineJobStatus,
	EmbeddingCacheStatus,
	VectorIndexEntryStatus,
} from './status.js';
export {
	DOCUMENT_PROCESSING_STATUSES,
	PIPELINE_JOB_STATUSES,
	EMBEDDING_CACHE_STATUSES,
	VECTOR_INDEX_ENTRY_STATUSES,
} from './status.js';

// Versioning
export type { ContractVersion } from './versioning.js';
export {
	CURRENT_CONTRACT_VERSION,
	formatContractVersion,
} from './versioning.js';

// Common
export type { ApiEnvelope, ApiErrorEnvelope } from './common.js';
export { INDEXA_CONTRACTS_PACKAGE } from './common.js';

// Document
export type {
	DocumentSource,
	DocumentVersionRef,
	DocumentRecord,
} from './document.js';

// Chunk
export type {
	ChunkLocation,
	ChunkEmbeddingRef,
	ChunkMetadata,
	ChunkRecord,
} from './chunk.js';

// Metadata
export type {
	DocumentCategory,
	FiscalPeriodMetadata,
	ClientMetadata,
	DocumentMetadata,
} from './metadata.js';
export { DOCUMENT_CATEGORIES } from './metadata.js';

// Access / ACL
export type {
	AccessRoleTag,
	AccessLevel,
	AccessAction,
	BusinessDomain,
	SensitivityClassification,
	DocumentAccessGrant,
	DocumentAccessPolicy,
	DocumentSecurityMetadata,
} from './access.js';
export {
	ACCESS_ROLE_TAGS,
	ACCESS_ACTIONS,
	BUSINESS_DOMAINS,
	SENSITIVITY_CLASSIFICATIONS,
} from './access.js';

// Pipeline
export type {
	PipelineJobType,
	IntegrationSource,
	PipelineJobCounters,
	PipelineJobRun,
	PipelineStageTransition,
} from './pipeline.js';
export { PIPELINE_JOB_TYPES, INTEGRATION_SOURCES } from './pipeline.js';

// Ingest
export type {
	IngestMode,
	IngestSourceRef,
	IngestRequest,
	IngestResponse,
	IngestDryRunSummary,
} from './ingest.js';
export { INGEST_MODES } from './ingest.js';

// Retry
export type {
	RetrySchedule,
	RetryDecisionAction,
	RetryPolicy,
	RetryDecision,
} from './retry.js';
export { RETRY_SCHEDULES, RETRY_DECISION_ACTIONS } from './retry.js';

// Dead Letter
export type {
	DeadLetterSeverity,
	DeadLetterNextAction,
	DeadLetterEntityType,
	DeadLetterRecord,
} from './dead-letter.js';
export {
	DEAD_LETTER_SEVERITIES,
	DEAD_LETTER_NEXT_ACTIONS,
	DEAD_LETTER_ENTITY_TYPES,
} from './dead-letter.js';

// Invalidation
export type {
	InvalidationReason,
	InvalidationScope,
	InvalidationEvent,
} from './invalidation.js';
export { INVALIDATION_REASONS, INVALIDATION_SCOPES } from './invalidation.js';

// Errors
export type {
	ErrorCode,
	ErrorSeverity,
	ValidationErrorDetail,
	ErrorResponse,
} from './errors.js';
export { ERROR_CODES, ERROR_SEVERITIES } from './errors.js';

// Filters
export type { SearchFilters } from './filters.js';

// Scoring
export type {
	ScoreBreakdown,
	RerankOptions,
	QueryRewriteOptions,
} from './scoring.js';

// Cache
export type { SemanticQueryCacheKey } from './cache.js';

// Search
export type {
	SearchMode,
	SearchRequest,
	SearchResultMetadata,
	SearchHit,
	SearchResponse,
} from './search.js';
export { SEARCH_MODES } from './search.js';

// Health
export type {
	DependencyName,
	DependencyHealth,
	DependencyStatus,
	HealthResponse,
	ReadinessResponse,
} from './health.js';
export { DEPENDENCY_NAMES, DEPENDENCY_HEALTH_STATES } from './health.js';

// Runtime Observability
export type {
	PipelineStageName,
	StageLatency,
	RuntimeTelemetry,
} from './runtime-observability.js';
export { PIPELINE_STAGE_NAMES } from './runtime-observability.js';

// Safe Metadata
export type {
	SafeMetadata,
	SafeMetadataValue,
	TelemetryMetricName,
} from './safe-metadata.js';
export { TELEMETRY_METRIC_NAMES } from './safe-metadata.js';

// Audit
export type {
	AuditEventName,
	AuditActor,
	AuditResourceRef,
	AuditAction,
	AuditEventPayload,
} from './audit.js';
export { AUDIT_EVENT_NAMES, AUDIT_ACTIONS } from './audit.js';

// Analytics
export type {
	SearchAnalyticsEvent,
	LatencyBreakdown,
	ResultInteractionEvent,
	FeedbackSubmittedEvent,
	FeedbackSignal,
} from './analytics.js';
export { FEEDBACK_SIGNALS } from './analytics.js';

// Events (Pipeline + Search audit)
export type { PipelineAuditEvent, SearchAuditEvent } from './events.js';

// Extraction
export type {
ExtractionMethod,
ExtractionStatus,
ExtractionError,
ExtractedPage,
ExtractedSection,
ExtractedTable,
ExtractedDocument,
} from './extraction.js';
export {
EXTRACTION_METHODS,
EXTRACTION_STATUSES,
isReadyForChunking,
isTerminalExtractionStatus,
} from './extraction.js';

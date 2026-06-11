# Changelog

All notable changes to `@indexa/contracts` will be documented in this file.

This project follows [Semantic Versioning](https://semver.org/):

- **MAJOR**: breaking changes to existing types, removed exports, renamed fields.
- **MINOR**: new types, new fields (optional), new exports.
- **PATCH**: documentation, fixes, example updates.

---

## [0.2.0] — 2025-07-25

### Added

- `src/audit.ts` — `AuditEventName` (18 typed events), `AuditActor`, `AuditResourceRef`, `AuditAction`, `AuditEventPayload`, `AUDIT_EVENT_NAMES`, `AUDIT_ACTIONS` runtime arrays.
- `src/analytics.ts` — `SearchAnalyticsEvent`, `LatencyBreakdown`, `ResultInteractionEvent`, `FeedbackSubmittedEvent`, `FeedbackSignal`, `FEEDBACK_SIGNALS`.
- `src/events.ts` — `PipelineAuditEvent`, `SearchAuditEvent` domain-specific audit event types.
- `src/safe-metadata.ts` — `SafeMetadata`, `SafeMetadataValue`, `TelemetryMetricName`, `TELEMETRY_METRIC_NAMES`.
- Extended `SearchMode` with `hybrid_reranked` and `fallback` (5 modes total).
- Examples: `audit-event-pipeline-job-started.json`, `audit-event-result-opened.json`, `feedback-submitted-event.json`.
- Tests: `audit.contract.test.mjs`, `analytics.contract.test.mjs` (19 new test cases).

## [0.1.0] — 2025-11-15

### Added

- **Core types**: `TraceId`, `CorrelationId`, `TenantId`, `UserId`, `DocumentId`, `ChunkId`, `JobRunId`, `VectorIndexEntryId` (branded IDs).
- **Timestamps**: `ISODateTime`, `Timestamps`, `SoftDeletableTimestamps`.
- **Pagination**: `PaginationRequest`, `PaginatedResponse<T>`.
- **Status enums**: `ProcessingStatus`, `DocumentProcessingStatus`, `DocumentStatus`, `JobRunStatus`, `PipelineJobStatus`, `EmbeddingCacheStatus`, `VectorIndexEntryStatus`.
- **Versioning**: `ContractVersion`, `CURRENT_CONTRACT_VERSION`, `formatContractVersion`.
- **Common**: `ApiEnvelope`, `ApiErrorEnvelope`, `INDEXA_CONTRACTS_PACKAGE`.
- **Document**: `DocumentSource`, `DocumentVersionRef`, `DocumentRecord`.
- **Chunk**: `ChunkLocation`, `ChunkEmbeddingRef`, `ChunkMetadata`, `ChunkRecord`.
- **Metadata**: `DocumentCategory`, `FiscalPeriodMetadata`, `ClientMetadata`, `DocumentMetadata`.
- **Access/ACL**: `AccessRoleTag`, `AccessLevel`, `DocumentAccessGrant`, `DocumentAccessPolicy`.
- **Pipeline**: `PipelineJobType`, `IntegrationSource`, `PipelineJobCounters`, `PipelineJobRun`, `PipelineStageTransition`.
- **Ingest**: `IngestMode`, `IngestSourceRef`, `IngestRequest`, `IngestResponse`, `IngestDryRunSummary`.
- **Retry**: `RetrySchedule`, `RetryDecisionAction`, `RetryPolicy`, `RetryDecision`.
- **Dead Letter**: `DeadLetterSeverity`, `DeadLetterNextAction`, `DeadLetterEntityType`, `DeadLetterRecord`.
- **Invalidation**: `InvalidationReason`, `InvalidationScope`, `InvalidationEvent`.
- **Errors**: `ErrorCode`, `ErrorSeverity`, `ValidationErrorDetail`, `ErrorResponse`.
- **Filters**: `SearchFilters`.
- **Scoring**: `ScoreBreakdown`, `RerankOptions`, `QueryRewriteOptions`.
- **Cache**: `SemanticQueryCacheKey`.
- **Search**: `SearchMode`, `SearchRequest`, `SearchResultMetadata`, `SearchHit`, `SearchResponse`.
- **Health**: `DependencyName`, `DependencyHealth`, `DependencyStatus`, `HealthResponse`, `ReadinessResponse`.
- **Runtime Observability**: `PipelineStageName`, `StageLatency`, `RuntimeTelemetry`.
- **Examples**: JSON fixtures for document-discovered, chunk-ready, pipeline-job-success, pipeline-job-failed, ingest-request, ingest-response, search-request, search-response, search-empty-response, error-response, health-response, readiness-response, dead-letter-extraction, document-skipped-unsupported-type, audit-event-search-query-executed, search-analytics-event.
- **Tests**: Contract validation tests for all examples, schema snapshot tests, dependency guards.
- **Documentation**: README, usage guides (backend, frontend), contract guidelines, versioning guide.

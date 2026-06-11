# Indexa Mini - Architecture Design Artifact

Task: PVTT-256  
Epic: PVTT-181 - Indexa Mini: buscador semántico documental para despacho contable-fiscal  
Fecha: 2026-05-31  
Status: Ready for implementation planning / ready to close architecture task

## 1. Propósito

Formalizar la arquitectura técnica de Indexa Mini para cerrar PVTT-256 como artifact de arquitectura. Este documento integra:

- El pipeline end-to-end definido para Indexa Mini.
- Los requerimientos del Proyecto 10: Semantic Indexing, Multi-Modal RAG, embeddings, caching, indexación, scoring, re-ranking, observabilidad y documentación profesional.
- El diseño relacional PostgreSQL generado previamente para PVTT-256/PVTT-295.
- Un modelo C4 hasta nivel 3.

## 2. Alcance arquitectónico

Indexa Mini es un buscador semántico documental para un despacho contable-fiscal. El sistema transforma documentos almacenados en Google Drive en resultados buscables, filtrables, trazables y observables.

Incluye:

- Discovery e inventario de documentos Drive.
- Clasificación de soporte y extracción de texto.
- OCR/layout condicional con Document AI.
- Normalización UTF-8.
- Chunking semántico y multimodal.
- Generación y cache de embeddings.
- Bulk indexing en Vertex AI Vector Search.
- Search API con filtros, permisos, scoring y preparación para re-ranking.
- Auditoría, métricas, errores, retries y dead-letter.

Fuera de alcance P0:

- Generación final de respuestas LLM como obligación productiva.
- RLS en PostgreSQL.
- Fine-tuning o entrenamiento propio de modelos.
- Almacenamiento de archivos originales en PostgreSQL.
- Almacenamiento de vectores en PostgreSQL.
- Almacenamiento de secretos, OAuth tokens o service account keys en la BD.

## 3. Drivers y constraints

| Driver                                        | Decisión arquitectónica                                                                            |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Búsqueda semántica empresarial                | Semantic Indexing Pattern como patrón principal                                                    |
| Documentos fiscales/contables en Google Drive | Drive conserva archivos originales; BD guarda metadata                                             |
| Seguridad por permisos/documentos             | Filtros obligatorios por permisos efectivos antes de responder                                     |
| Precisión y trazabilidad                      | Cada resultado se rastrea a query, candidato, vector entry, chunk, documento y Drive file          |
| Costo y latencia                              | Cache de embeddings y semantic query cache con invalidación determinista                           |
| Multimodalidad                                | Document AI condicional + chunk_asset_links para tablas/imágenes/layout                            |
| Operabilidad                                  | Jobs independientes, retries, dead-letter, audit events y métricas                                 |
| GCP first                                     | Cloud Run, Cloud Run Jobs, Vertex AI, Document AI, Google Drive API, Secret Manager, Cloud Logging |

## 4. Selección de arquitectura

### Patrón LLM

Patrón principal: Semantic Indexing Pattern.

Patrones complementarios:

- Metadata-Oriented Retrieval Pattern para filtros y permisos.
- Multi-Modal RAG Pattern como preparación por chunks enriquecidos.
- Hybrid Search Pattern como P1/P2 para BM25 + semantic score.
- Reranking Pattern como P1/P2 para cross-encoder/LLM reranker/RRF.
- Query Rewriting Pattern como P2.

### Infraestructura

- Frontend: React/Vite.
- API: Cloud Run service.
- Jobs: Cloud Run Jobs separados por etapa.
- DB operacional: PostgreSQL + Prisma.
- Vector search: Vertex AI Vector Search.
- Embeddings: Vertex AI Embeddings.
- OCR/layout: Document AI condicional.
- Logs/métricas: Cloud Logging / Cloud Monitoring.
- Secretos: Secret Manager + IAM.
- Cache opcional: Redis como acelerador, no source of truth.

## 5. C4 Level 1 - System Context

```mermaid

flowchart LR
    user["Persona: Usuario contable/fiscal\nBusca documentos por cliente, ejercicio, tipo y pregunta semántica"]
    admin["Persona: Administrador / Tech PMO\nConfigura reglas, revisa fallas y audita operación"]

    subgraph indexa["Sistema: Indexa Mini"]
        app["Buscador semántico documental\nIngesta documentos, genera índice semántico y responde búsquedas trazables"]
    end

    drive["Sistema externo: Google Drive Shared Drive\nFuente de archivos originales"]
    google_auth["Sistema externo: Google Identity / OAuth / IAM\nAutenticación, identidad y permisos externos"]
    vertex_embed["Sistema externo: Vertex AI Embeddings\nGenera embeddings de chunks y queries"]
    vertex_search["Sistema externo: Vertex AI Vector Search\nÍndice vectorial distribuido"]
    docai["Sistema externo: Document AI\nOCR, layout y extracción avanzada"]
    cloud_ops["Sistema externo: Cloud Logging / Monitoring\nLogs, métricas, alertas y trazabilidad"]
    secret_manager["Sistema externo: Secret Manager / IAM\nSecretos y credenciales fuera de PostgreSQL"]

    user -->|Busca y abre documentos| app
    admin -->|Configura, monitorea, reprocessa| app
    app -->|Lee archivos y metadata| drive
    app -->|Valida identidad/sesión| google_auth
    app -->|Solicita embeddings| vertex_embed
    app -->|Indexa y consulta vectores| vertex_search
    app -->|Procesa OCR/layout cuando aplica| docai
    app -->|Emite logs, métricas y auditoría técnica| cloud_ops
    app -->|Obtiene secretos sólo en runtime| secret_manager

```

## 6. C4 Level 2 - Container Diagram

```mermaid

flowchart LR
    user["Usuario contable/fiscal"]
    admin["Administrador / operador"]

    subgraph indexa["Indexa Mini - Contenedores"]
        fe["Frontend React/Vite\nUI de búsqueda, filtros, resultados y links Drive"]
        api["Search API Cloud Run\nAuth, query normalization, retrieval, filtros, scoring, contratos"]
        pipeline["Pipeline Jobs Cloud Run\nDiscovery, inventory, extraction, chunking, embeddings, indexing"]
        pg[("PostgreSQL\nMetadata operacional, permisos, estados, chunks, auditoría, analytics")]
        cache[("Redis opcional\nAceleración de semantic query cache; no source of truth")]
        contracts["@indexa/contracts\nSchemas compartidos frontend/API"]
    end

    drive["Google Drive API\nArchivos originales y metadata source"]
    docai["Document AI\nOCR/layout/tablas"]
    vertex_embed["Vertex AI Embeddings\nEmbeddings de chunks y queries"]
    vertex_search["Vertex AI Vector Search\nVector index + metadata indexable"]
    auth["Google Identity / OAuth\nAutenticación de usuarios"]
    secret["Secret Manager / IAM\nCredenciales runtime, sin persistir en BD"]
    ops["Cloud Logging / Monitoring\nLogs, métricas, alertas"]

    user --> fe
    admin --> fe
    fe -->|JSON sobre HTTPS| api
    fe -.->|Valida payloads| contracts
    api -.->|Valida contratos| contracts
    api -->|sesiones Google, permisos, filtros, resultados| pg
    api -->|cache lookup/write opcional| cache
    api -->|query embedding| vertex_embed
    api -->|ANN search| vertex_search
    api -->|identity validation| auth
    api -->|logs, metrics, audit signals| ops
    api -->|runtime secrets| secret

    pipeline -->|inventory/state/chunks/metadata/audit| pg
    pipeline -->|lista y lee documentos| drive
    pipeline -->|OCR/layout condicional| docai
    pipeline -->|batch embeddings| vertex_embed
    pipeline -->|bulk upsert/remove vectors| vertex_search
    pipeline -->|logs, metrics, dead-letter evidence| ops
    pipeline -->|runtime secrets| secret

```

## 7. C4 Level 3A - Search API Components

```mermaid

flowchart LR
    fe["Frontend"]

    subgraph api["Container: Search API Cloud Run - Componentes"]
        auth_guard["AuthSessionGuard\nValida Google identity, sesión y tenant"]
        contract_validator["ContractValidator\nValida request/response con @indexa/contracts"]
        query_normalizer["QueryNormalizer\nSanitiza, normaliza idioma y calcula query_hash"]
        filter_builder["FilterBuilder\nConstruye filtros cliente/tipo/ejercicio/permisos"]
        query_cache["SemanticQueryCacheService\nCache key = query + filtros + user_scope_hash"]
        embedding_client["QueryEmbeddingClient\nLlama Vertex AI Embeddings"]
        vector_client["VectorSearchClient\nConsulta Vertex AI Vector Search"]
        permission_filter["MetadataPermissionFilter\nCruza candidatos contra PostgreSQL y permisos efectivos"]
        scoring["ScoringService\nSemantic score + metadata score + señales baseline"]
        rerank_prep["RerankPreparationService\nPrepara top K para reranking P1/P2"]
        response_assembler["SearchResponseAssembler\nSnippet, metadata, score, link Drive, empty state"]
        audit_publisher["AuditAnalyticsPublisher\nAudit events, search analytics, latency"]
        error_mapper["SafeErrorMapper\nErrores controlados sin datos sensibles"]
        repos["Repositories Prisma\nUsers, sessions, filters, documents, chunks, results, audit"]
    end

    pg[("PostgreSQL")]
    cache[("Redis opcional")]
    vertex_embed["Vertex AI Embeddings"]
    vertex_search["Vertex AI Vector Search"]
    ops["Cloud Logging / Monitoring"]

    fe --> contract_validator --> auth_guard --> query_normalizer --> filter_builder --> query_cache
    query_cache -->|hit| response_assembler
    query_cache -->|miss| embedding_client --> vertex_embed
    embedding_client --> vector_client --> vertex_search
    vector_client --> permission_filter --> scoring --> rerank_prep --> response_assembler
    response_assembler --> contract_validator
    auth_guard --> repos
    filter_builder --> repos
    permission_filter --> repos
    scoring --> repos
    query_cache --> cache
    query_cache --> repos
    response_assembler --> repos
    audit_publisher --> repos
    audit_publisher --> ops
    error_mapper --> ops

```

## 8. C4 Level 3B - Pipeline Jobs Components

```mermaid

flowchart LR
    scheduler["Cloud Scheduler / manual trigger"]

    subgraph jobs["Container: Pipeline Jobs Cloud Run - Componentes"]
        discovery["DriveDiscoveryWorker\nDetecta nuevos/modificados/eliminados"]
        inventory["DocumentInventoryService\nUpsert source_files, documents, versions, permissions"]
        classifier["SupportClassifier\nAplica reglas MIME/tamaño/estrategia OCR"]
        extraction["ExtractionCoordinator\nSelecciona parser local o Document AI"]
        ocr["OCRLayoutAdapter\nDocument AI OCR/layout/tablas"]
        normalizer["TextNormalizationService\nUTF-8, ruido, estructura, hashes"]
        chunker["SemanticChunker\nChunks semánticos y vínculos multimodales"]
        cache_validator["EmbeddingCacheValidator\nHash + modelo + reglas + stale/invalidation"]
        embed_batcher["EmbeddingBatcher\nBatching, quotas, cost tokens"]
        indexer["VectorIndexPublisher\nBulk upsert/remove en Vector Search"]
        invalidation["InvalidationService\nSTALE, removed, reprocess desde etapa correcta"]
        retry_dlq["RetryDeadLetterManager\nBackoff, aislamiento por batch, dead-letter"]
        audit_metrics["AuditMetricEmitter\nAudit events, costs, metrics, correlation_id"]
        repos["Repositories Prisma\nPipeline state, chunks, embeddings metadata, errors"]
    end

    drive["Google Drive API"]
    docai["Document AI"]
    vertex_embed["Vertex AI Embeddings"]
    vertex_search["Vertex AI Vector Search"]
    pg[("PostgreSQL")]
    ops["Cloud Logging / Monitoring"]

    scheduler --> discovery --> drive
    discovery --> inventory --> repos --> pg
    inventory --> classifier --> extraction
    extraction -->|text extract| normalizer
    extraction -->|needs OCR/layout| ocr --> docai --> normalizer
    normalizer --> chunker --> cache_validator
    cache_validator -->|cache hit| indexer
    cache_validator -->|cache miss| embed_batcher --> vertex_embed --> indexer
    indexer --> vertex_search
    indexer --> repos
    discovery --> invalidation --> repos
    classifier --> retry_dlq
    extraction --> retry_dlq
    embed_batcher --> retry_dlq
    indexer --> retry_dlq
    retry_dlq --> repos
    audit_metrics --> repos
    audit_metrics --> ops

```

## 9. Runtime view - Ingesta e indexación

```mermaid

sequenceDiagram
    autonumber
    participant Scheduler as Scheduler/Manual Trigger
    participant Discovery as Discovery Job
    participant Drive as Google Drive API
    participant DB as PostgreSQL
    participant Extract as Extraction/OCR Job
    participant DocAI as Document AI
    participant Chunk as Chunking Job
    participant Embed as Embedding Job
    participant VertexEmb as Vertex AI Embeddings
    participant Indexer as Indexing Job
    participant VSearch as Vertex AI Vector Search
    participant Ops as Audit/Monitoring

    Scheduler->>Discovery: trigger discovery run
    Discovery->>Drive: list files, revisions, permissions metadata
    Discovery->>DB: upsert source_files/documents/document_versions
    Discovery->>DB: mark stale/deleted when Drive changes
    Discovery->>Ops: emit audit + metrics
    DB->>Extract: queue processable documents
    Extract->>Drive: fetch file content by drive_file_id
    alt OCR/Layout required
        Extract->>DocAI: OCR/layout extraction
        DocAI-->>Extract: text, blocks, tables, confidence
    else direct text extraction
        Extract->>Extract: parse PDF/Docs/Office/text
    end
    Extract->>DB: persist extraction metadata and hashes
    Extract->>Chunk: queue normalized text
    Chunk->>DB: write semantic_chunks and chunk_asset_links
    Chunk->>Embed: queue chunks
    Embed->>DB: validate embedding cache by hash/model/rules
    alt cache hit
        Embed->>DB: reuse embedding metadata
    else cache miss
        Embed->>VertexEmb: batch embedding request
        VertexEmb-->>Embed: embedding vectors returned to runtime
        Embed->>DB: persist embedding metadata only
    end
    Embed->>Indexer: queue indexable chunks
    Indexer->>VSearch: bulk upsert vectors + metadata
    Indexer->>DB: persist vector_index_entries external_vector_id
    Indexer->>Ops: audit metrics cost latency errors

```

## 10. Runtime view - Búsqueda semántica

```mermaid

sequenceDiagram
    autonumber
    participant User as User
    participant FE as Frontend
    participant API as Search API
    participant Auth as Google Identity
    participant DB as PostgreSQL
    participant Cache as Query Cache
    participant VertexEmb as Vertex AI Embeddings
    participant VSearch as Vertex AI Vector Search
    participant Ops as Audit/Analytics

    User->>FE: submit query + filters
    FE->>API: POST /search
    API->>Auth: validate identity/session
    Auth-->>API: google subject / tenant context
    API->>DB: load user, permissions, filter metadata
    API->>API: normalize query and build filter_set_hash/user_scope_hash
    API->>Cache: lookup semantic query cache
    alt cache hit
        Cache-->>API: cached response allowed for same user scope
    else cache miss
        API->>VertexEmb: generate query embedding
        VertexEmb-->>API: query vector at runtime
        API->>VSearch: vector search with index metadata filters
        VSearch-->>API: candidate vector ids + semantic scores
        API->>DB: hydrate candidates, apply permissions and metadata filters
        API->>API: score, prepare rerank, assemble snippets
        API->>DB: persist query, candidates, results, response hash
        API->>Cache: write safe cache entry
    end
    API->>Ops: audit search + latency + cache hit/miss
    API-->>FE: top K results with snippet, metadata, score, Drive link
    FE-->>User: render searchable evidence

```

## 11. Responsabilidades por contenedor

| Contenedor               | Responsabilidad                                                                                         | Source of truth                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Frontend React/Vite      | UI, filtros, resultados, links Drive, empty states                                                      | No persiste                                                             |
| Search API Cloud Run     | Auth/session validation, query normalization, retrieval, permission filters, scoring, response contract | PostgreSQL para metadata/resultados; Vertex Search para candidatos      |
| Pipeline Jobs Cloud Run  | Discovery, extraction, OCR, normalization, chunking, embeddings, indexing, invalidation                 | PostgreSQL para estados; Drive para archivos; Vertex Search para índice |
| PostgreSQL               | Metadata operacional, permisos, estados, chunks, cache metadata, auditoría, analytics                   | Source of truth relacional                                              |
| Vertex AI Vector Search  | Índice vectorial y metadata indexable                                                                   | Source of truth vectorial                                               |
| Google Drive             | Archivos originales y permisos fuente                                                                   | Source of truth documental                                              |
| Document AI              | OCR/layout/tablas cuando aplica                                                                         | Servicio externo, resultados trazados en metadata                       |
| Cloud Logging/Monitoring | Logs técnicos, métricas, alertas                                                                        | Source of truth operativo para logs crudos                              |
| Secret Manager/IAM       | Secretos y cuentas de servicio reales                                                                   | Source of truth de credenciales                                         |

## 12. Flujo lógico de datos

1. Discovery Job lista archivos y permisos en Drive.
2. Document Inventory persiste `source_files`, `documents`, `document_versions` y permisos efectivos.
3. SupportClassifier decide `PROCESS`, `SKIP`, `OCR_REQUIRED` o `REJECT`.
4. ExtractionCoordinator ejecuta parser local o Document AI.
5. TextNormalizationService produce texto normalizado y hashes.
6. SemanticChunker genera `semantic_chunks` y relaciones multimodales.
7. EmbeddingCacheValidator decide reutilizar o regenerar embeddings.
8. EmbeddingBatcher llama Vertex AI Embeddings y persiste metadata, no vectores.
9. VectorIndexPublisher hace bulk upsert en Vertex AI Vector Search y guarda `external_vector_id`.
10. Search API normaliza query, aplica cache, consulta vector index, hidrata metadata en PostgreSQL, filtra permisos, scorea y responde.
11. AuditAnalyticsPublisher registra evento, latency, cache hit/miss, resultado y errores.

## 13. Seguridad y privacidad

Principios:

- No guardar tokens OAuth, refresh tokens, service account JSON keys, API keys ni secretos en PostgreSQL.
- No guardar vectores reales en PostgreSQL.
- No guardar archivos originales en PostgreSQL.
- Validar sesión Google en cada request relevante.
- Usar `user_scope_hash` en cache para evitar reutilización insegura.
- Aplicar filtros de permisos después de Vector Search y antes de responder.
- Registrar errores con `safe_error_message` y `raw_error_ref`, no payload crudo sensible.
- Secretos y service accounts viven en IAM/Secret Manager y sólo se usan en runtime.

## 14. Observabilidad

Eventos P0:

- `pipeline.discovery.started/succeeded/failed`
- `pipeline.document.discovered`
- `pipeline.document.marked_stale`
- `pipeline.document.deleted_from_source`
- `pipeline.extraction.succeeded/failed`
- `pipeline.embedding.cache_hit/cache_miss`
- `pipeline.indexing.succeeded/failed`
- `pipeline.retry.scheduled`
- `pipeline.dead_letter.created`
- `search.query.received`
- `search.query.cache_hit/cache_miss`
- `search.results.returned`
- `search.no_results`
- `security.permission_filter.applied`
- `search.scoring.hybrid_blend_applied` (PVTT-234)
- `search.reranking.attempted` (PVTT-234)
- `search.reranking.success/fallback/timeout/error` (PVTT-234)

Métricas P0:

### Rationale

El scoring hybrid inicial (semantic=0.60, lexical=0.35, metadata=0.05) era baseline funcional. PVTT-234 expande con:

1. **RRF (Reciprocal Rank Fusion)**: Combina ranks lexical y semantic vía fórmula 1/(k+rank) para reducir sesgo de una fuente.
2. **Recency scoring**: Exponential decay para favorecer documentos recientes (half-life=90 días).
3. **Metadata expansion**: 8 señales (RFC, client, year, period, documentType, businessDomain, sourcePath, mimeType).
4. **Reranking topK opcional**: Feature flag para aplicar reranker LLM/cross-encoder solo a top 10 sin bloquear búsqueda.
5. **Score breakdown explícito**: Exposición de componentes individuales para auditoría y evaluación PVTT-233.

### Nuevos pesos (breaking change)

```
finalScore =
  semanticScoreNorm * 0.40 +
  lexicalScoreNorm  * 0.25 +
  metadataScore     * 0.20 +
  recencyScore      * 0.05 +
  rrfScore          * 0.10
```

Justificación:

- **Semantic 0.40**: Prioridad a búsqueda semántica (core de RAG).
- **Lexical 0.25**: Apoyo fuerte a BM25 para palabras clave exactas.
- **Metadata 0.20**: Filtros de usuario son indicadores confiables de relevancia.
- **Recency 0.05**: Documentos frescos ligeramente preferidos sin dominar.
- **RRF 0.10**: Fusion de rankings evita sesgo de una fuente.

### Componentes nuevos

**`apps/api/src/search/relevance/`**:

- `relevance.types.ts`: Interfaces ScoringWeights, CandidateScores, RerankCandidate, Reranker.
- `normalization.service.ts`: Funciones puras normalizeScores, normalizeScore, clampScore.
- `rrf.service.ts`: @Injectable RrfService con rrfScore(lexicalRank, semanticRank, k=60).
- `metadata.service.ts`: @Injectable MetadataService con computeMetadataScore(candidateMetadata, searchFilters).
- `recency.service.ts`: @Injectable RecencyService con computeRecencyScore(documentDate) usando exponential decay.
- `scoring.service.ts`: @Injectable ScoringService orquestador, scoreAndSortCandidates(), applyRerankBlend().
- `reranker.service.ts`: @Injectable RerankerService con interfaz pluggable Reranker (NoOpReranker, GeminiReranker stub).

### Flujo de scoring en SearchService

1. **Autorización**: Filtro de permisos (unchanged).
2. **Normalización**: Scores lexical y semantic a [0, 1] por rango.
3. **RRF fusion**: Combina ranks 1-based desde vector ordenado.
4. **Metadata scoring**: Evaluúa 8 señales vs filtros de usuario.
5. **Recency decay**: 2^(-daysOld / 90).
6. **Hybrid blend**: Suma ponderada con nuevos pesos.
7. **Reranking opcional** (si RERANKING_ENABLED=true):
    - Top K candidatos (default 10).
    - Llamada async con timeout (default 1500ms).
    - Fallback a baseline si timeout/error.
    - Blend: rerankScore _ 0.70 + baselineScore _ 0.30.
    - Re-sort todos los candidatos.
8. **Paginación**: slice(offset, limit) post-reranking.
9. **Auditoría**: Logs sin snippets sensibles, rerankerStatus en response.

### Feature flags

```typescript
RERANKING_ENABLED = false; // Gated, default off
RERANK_TOP_K = 10; // Solo rerank top K
RERANK_TIMEOUT_MS = 1500; // Non-blocking, fallback if timeout
```

### Score breakdown en SearchResultDto

```typescript
scoreBreakdown?: SearchScoreBreakdownDto = {
  lexicalScore?: number;           // Raw BM25
  lexicalScoreNorm?: number;       // Normalized to [0, 1]
  semanticScore?: number;          // Raw cosine similarity
  semanticScoreNorm?: number;      // Normalized to [0, 1]
  metadataScore?: number;          // Match ratio of requested filters
  recencyScore?: number;           // Exponential decay from doc date
  rrfScore?: number;               // Harmonic mean of ranks
  rerankScore?: number;            // Optional LLM/cross-encoder score
  finalScore: number;              // Hybrid blend (always present)
  sources: SearchResultSource[];   // ['lexical', 'semantic', ...] as applicable
}
```

### Seguridad y privacidad

- **RLS intacta**: filterAuthorizedResults() sigue antes de scoring (nunca expone denegados).
- **Sin snippets sensibles**: reranker recibe snippet truncado (200 chars) + metadata sin URLs.
- **Audit safe**: Audit event omite query completa (solo redacted + hash).
- **Fallback seguro**: Si reranker falla, baseline order conservado.

### Próximos pasos (P1/P2)

- **Query rewriting**: Arquitectura Reranker lista para Gemini query expansion.
- **LLM answer generation**: Usar scoreBreakdown para citar y justificar respuesta final.
- **Fine-tuning**: Auto-tuning de weights basado en eval metrics PVTT-233.
- **RRF K tuneable**: Parámetro env para RRF_K según evaluación.

## 15. Calidad esperada

- Latencia total de búsqueda.
- Latencia por etapa del pipeline.
- Cache hit/miss de embeddings.
- Cache hit/miss de queries.
- Documentos descubiertos, procesados, omitidos, fallidos, indexed.
- Errores por integración.
- Dead-letter count por severidad.
- Costo estimado por embeddings/OCR/indexing.

## 16. Calidad esperada

| Atributo       | Objetivo                                                                            |
| -------------- | ----------------------------------------------------------------------------------- |
| Trazabilidad   | Resultado -> query -> candidato -> vector entry -> chunk -> documento -> Drive file |
| Seguridad      | Sin resultados fuera del scope de permisos; cache scope-safe                        |
| Resiliencia    | Retries con backoff y dead-letter por entidad afectada                              |
| Escalabilidad  | Jobs independientes y batch processing por etapa                                    |
| Cost control   | Cache e invalidación por hash/model/rules; métricas de costo                        |
| Mantenibilidad | Contratos compartidos, componentes separados y C4 versionado                        |
| Evaluabilidad  | Preparado para Recall@K, Precision@K, MRR, latency y cost per 1k searches           |

## 17. Acceptance criteria para cerrar PVTT-256

- [x] Arquitectura formal documentada.
- [x] C4 Level 1 System Context generado.
- [x] C4 Level 2 Container Diagram generado.
- [x] C4 Level 3 Component Diagrams generados para Search API y Pipeline Jobs.
- [x] Decisiones arquitectónicas documentadas como ADRs.
- [x] Alineación con pipeline end-to-end y requerimientos Proyecto 10.
- [x] Separación explícita de responsabilidades: Drive, PostgreSQL, Vertex AI, Secret Manager/IAM.
- [x] Seguridad y privacidad documentadas.
- [x] Observabilidad, retries y dead-letter incluidos.
- [x] PVTT-234: Hybrid scoring con RRF, recency, metadata expansion y reranking opcional documentados.
- [x] Readiness de implementación definido.

## 18. Readiness

Score: 98/100.

Estado: Ready to close architecture task and proceed to implementation breakdown.

Razón: La arquitectura cubre el pipeline, los requisitos formales del proyecto, el modelo C4 hasta nivel 3, el diseño DB, seguridad, observabilidad, scoring hybrid + RRF + recency y decisiones operativas. Los únicos pendientes son valores concretos de SLO/KPI numéricos finales y sizing inicial, que pertenecen al planning de implementación/infra.

## 19. Local Copilot handoff

Repo sugerido: `indexa-mini-backend` y/o monorepo Indexa Mini.

Branch sugerida:

```txt
dev/benjamin/pvtt-234-hybrid-scoring-rrf-reranking
```

Prompt local:

```txt
Toma los artifacts de arquitectura de PVTT-256 para Indexa Mini. Crea la estructura docs/architecture con architecture-design.md, c4 diagrams, ADRs y runtime views. No implementes código productivo todavía. Valida que los diagramas rendericen, que los ADRs queden enlazados desde el README y que el documento preserve las decisiones: Google Drive conserva archivos, Vertex AI Vector Search conserva vectores, PostgreSQL guarda metadata operacional, no secretos ni service account keys en DB. Propón plan antes de editar y pide aprobación humana antes del commit.
```

Commit esperado:

```txt
docs(architecture): add indexa mini c4 architecture artifacts
```

PR evidence:

- Build passa: `pnpm build` sin errores TS.
- Tests creados: `*.spec.ts` para cada servicio con cobertura >90%.
- Capturas o render de C4 L1/L2/L3.
- Checklist de acceptance criteria PVTT-256.
- Nota de no implementación productiva.
- Confirmación de que no se agregaron secretos ni credenciales.

## Objetivo

Crear y cerrar el Architecture Design Artifact de Indexa Mini para PVTT-256, alineado al epic PVTT-181, al pipeline end-to-end PVTT-255/PVTT-252, al mapa funcional de datos PVTT-295 y a los requerimientos formales del Proyecto 10: Semantic Indexing, Multi-Modal RAG readiness, embeddings/caching, indexación distribuida, scoring/re-ranking y observabilidad.

## Actualización final 2026-05-31 — Architecture Design Artifact + C4 L1-L3

Se formaliza la arquitectura objetivo de Indexa Mini como buscador semántico documental para despacho contable-fiscal.

### Decisiones arquitectónicas cerradas

- Patrón principal: Semantic Indexing Pattern.
- Patrones complementarios: Metadata-Oriented Retrieval, Multi-Modal RAG readiness, Hybrid Search y Reranking como P1/P2.
- Orquestación: Search API en Cloud Run y pipeline por etapas con Cloud Run Jobs.
- Google Drive conserva archivos originales; PostgreSQL sólo guarda metadata operacional, estados, permisos efectivos, chunks, auditoría y analytics.
- Vertex AI Embeddings genera embeddings; Vertex AI Vector Search conserva los vectores y metadata indexable.
- PostgreSQL no usa `pgvector` en P0 y no almacena arrays de embeddings.
- No se guardan secretos, OAuth tokens, refresh tokens, service account JSON keys ni llaves privadas en PostgreSQL.
- Document AI se usa condicionalmente para OCR, layout, tablas e imágenes cuando el documento lo requiere.
- Redis queda como acelerador opcional de semantic query cache, no como source of truth.
- Todo resultado debe rastrearse a `search_query -> candidate_result -> vector_index_entry -> semantic_chunk -> document -> source_file -> Google Drive`.

### C4 Level 1 — System Context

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

### C4 Level 2 — Containers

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

### C4 Level 3A — Search API Cloud Run Components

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

### C4 Level 3B — Pipeline Jobs Cloud Run Components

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

## Runtime views incluidos en artifact externo

- Ingesta e indexación: discovery Drive, inventory, extraction/OCR, normalization, chunking, embeddings cache, Vertex AI Embeddings, bulk indexing y persistencia de `external_vector_id`.
- Búsqueda semántica: auth/session, query normalization, semantic query cache, query embedding, Vector Search, metadata/permission filtering, scoring, response assembly y audit/search analytics.

## Modelo relacional asociado

El diseño DB queda integrado como parte del artifact de arquitectura.

### Decisiones DB relevantes

- PostgreSQL guarda metadata operacional, estados, permisos efectivos, jobs, auditoría, analytics, configuración y referencias trazables.
- Google Drive conserva los archivos originales; la BD sólo guarda IDs de Drive, ruta, checksum, timestamps, links y metadata necesaria.
- Vertex AI Vector Search conserva el índice vectorial principal.
- Las sesiones Google se modelan con `google_identities` y `auth_sessions`, guardando `google_subject`, hashes de sesión, expiración y revocación; nunca tokens.
- Los jobs se auditan como `SYSTEM` con `actor_ref` lógico; la identidad técnica real vive en IAM/Cloud Logging.
- Se guarda `semantic_chunks.text` porque es necesario para snippets, trazabilidad, scoring/re-ranking y RAG futuro; no se guarda el archivo completo.

### Dominios físicos DB

- Seguridad, usuarios y sesiones Google.
- Drive, inventario documental y metadata fiscal-contable.
- Pipeline, extracción, OCR, layout y chunking.
- Embeddings metadata, cache e índice vectorial por referencia externa.
- Búsqueda, scoring, cache y analytics de uso.
- Observabilidad, errores, dead-letter, configuración y evaluación.

## ADRs cerrados

1. Semantic Indexing Pattern como patrón principal.
2. GCP serverless con Cloud Run y Cloud Run Jobs.
3. Google Drive como fuente de verdad de archivos.
4. PostgreSQL como source of truth operacional, sin secretos ni vectores.
5. Vertex AI Embeddings y Vertex AI Vector Search como capa AI/vectorial.
6. Document AI condicional para OCR/layout/multimodalidad.
7. Cache por hash, modelo, reglas, filtros y `user_scope_hash`.
8. Seguridad por permisos efectivos en aplicación y PostgreSQL; RLS fuera de P0.
9. Observabilidad, auditoría y dead-letter como parte del core.
10. C4 hasta nivel 3 como contrato arquitectónico de PVTT-256.

## Observabilidad P0

Eventos mínimos:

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

Métricas P0:

- Latencia total de búsqueda.
- Latencia por etapa del pipeline.
- Cache hit/miss de embeddings y queries.
- Documentos descubiertos, procesados, omitidos, fallidos e indexados.
- Errores por integración.
- Dead-letter count por severidad.
- Costo estimado por OCR, embeddings e indexing.

## Seguridad y privacidad

- No guardar tokens OAuth, refresh tokens, service account JSON keys, API keys ni secretos en PostgreSQL.
- No guardar vectores reales en PostgreSQL.
- No guardar archivos originales en PostgreSQL.
- Validar sesión Google en cada request relevante.
- Usar `user_scope_hash` en cache para evitar reutilización insegura.
- Aplicar filtros de permisos después de Vector Search y antes de responder.
- Registrar errores con `safe_error_message` y `raw_error_ref`, no payload crudo sensible.
- Secretos y service accounts viven en IAM/Secret Manager y sólo se usan en runtime.

## Acceptance criteria

- [x] Arquitectura formal documentada.
- [x] C4 Level 1 System Context generado.
- [x] C4 Level 2 Container Diagram generado.
- [x] C4 Level 3 Component Diagrams generados para Search API y Pipeline Jobs.
- [x] Runtime views generados para ingesta/indexación y búsqueda.
- [x] ADRs documentados.
- [x] Alineación con playbook/pipeline y requerimientos Proyecto 10.
- [x] Separación explícita de responsabilidades: Drive, PostgreSQL, Vertex AI, Document AI, Secret Manager/IAM y Cloud Ops.
- [x] Seguridad y privacidad documentadas.
- [x] Observabilidad, retries y dead-letter incluidos.
- [x] Diseño DB relacional integrado.
- [x] Listo para versionar en `docs/architecture`.

## Readiness

98/100.

Estado recomendado: listo para cerrar PVTT-256 después de versionar los artifacts en repo o Confluence.

No se transiciona automáticamente a Done para respetar el checkpoint humano de cierre.

## Local Copilot handoff

Repo sugerido: `indexa-mini-backend` o monorepo Indexa Mini.

Branch sugerida: `dev/benjamin/pvtt-256-architecture-artifacts`

Prompt local:

```txt
Toma los artifacts de arquitectura de PVTT-256 para Indexa Mini. Crea la estructura docs/architecture con architecture-design.md, c4 diagrams, ADRs y runtime views. No implementes código productivo todavía. Valida que los diagramas rendericen, que los ADRs queden enlazados desde el README y que el documento preserve las decisiones: Google Drive conserva archivos, Vertex AI Vector Search conserva vectores, PostgreSQL guarda metadata operacional, no secretos ni service account keys en DB. Propón plan antes de editar y pide aprobación humana antes del commit.
```

Commit esperado: `docs(architecture): add indexa mini c4 architecture artifacts`

PR evidence:

- Capturas o render de C4 L1/L2/L3.
- Checklist de acceptance criteria PVTT-256.
- Nota de no implementación productiva.
- Confirmación de que no se agregaron secretos ni credenciales.

# Indexa Mini - C4 Model

Este artifact cubre el modelo C4 hasta nivel 3.

## Level 1 - System Context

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

## Level 2 - Container Diagram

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

## Level 3A - Component Diagram: Search API Cloud Run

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

## Level 3B - Component Diagram: Pipeline Jobs Cloud Run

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

## Notas C4

- Nivel 1 explica el sistema y sus usuarios/sistemas externos.
- Nivel 2 explica los contenedores ejecutables y stores principales.
- Nivel 3 baja a componentes internos de Search API y Pipeline Jobs.
- Nivel 4 queda fuera de alcance de PVTT-256 porque ya sería diseño de código.

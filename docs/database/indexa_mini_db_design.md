# Indexa Mini — Diseño relacional PostgreSQL

## Contexto y decisiones base

Este diseño convierte el mapa funcional de datos de Indexa Mini en un modelo físico relacional para PostgreSQL, sin forzar dentro de la base lo que pertenece a Google Drive, Vertex AI, Secret Manager/IAM o a servicios externos.

Decisiones que gobiernan el diseño:

1. PostgreSQL guarda metadata operacional, estados, permisos efectivos, jobs, auditoría, analytics, configuración y referencias trazables.
2. Google Drive conserva los archivos originales; la BD sólo guarda `drive_file_id`, ruta, checksums, timestamps, links y snapshots necesarios.
3. Vertex AI Vector Search conserva los vectores; la BD no usa `pgvector` ni almacena arrays de embeddings.
4. Secretos, llaves, tokens OAuth, JSON de service accounts y credenciales no se guardan en la BD. Como máximo se permite una referencia lógica no secreta a un perfil externo gestionado por Secret Manager/IAM.
5. No se persisten service accounts como entidad de seguridad de aplicación. Los jobs se auditan como `SYSTEM` con `actor_ref` lógico, por ejemplo `cloud-run-job:discovery`, y su identidad real queda en IAM/Cloud Logging.
6. Se almacena texto de chunks porque es necesario para snippets, re-ranking, trazabilidad y futuras respuestas RAG. No se almacena el archivo completo.
7. Se normalizan entidades estables y de alto uso; se usa JSONB sólo para metadata flexible, filtros variables, payload hashes y evidencia no tabular.
8. RLS queda fuera del alcance inicial por decisión de la épica; la seguridad se ejecuta en aplicación con filtros por permisos efectivos y restricciones DB.

## Qué NO va en PostgreSQL

| Elemento                                  | Ubicación correcta                        | En BD se guarda                                               |
| ----------------------------------------- | ----------------------------------------- | ------------------------------------------------------------- |
| Archivo original PDF/Doc/imagen           | Google Drive                              | `drive_file_id`, `web_view_link`, `checksum`, ruta y metadata |
| Embedding vectorial                       | Vertex AI Vector Search                   | `external_vector_id`, modelo, dimensión, hash y estado        |
| Tokens OAuth / ID tokens / refresh tokens | Proveedor auth / Secret Manager / runtime | `session_hash`, `google_subject`, expiración, revocación      |
| Service account JSON keys                 | IAM / Secret Manager                      | Nada; sólo `actor_ref` lógico en auditoría/jobs               |
| Secretos / contraseñas / llaves privadas  | Secret Manager / LastPass / IAM           | Nada; opcional `auth_profile_key` no secreto                  |
| Logs crudos sensibles                     | Cloud Logging seguro                      | `raw_error_ref` y mensaje seguro                              |

## Dominios físicos

### Seguridad, usuarios y sesiones Google

- `tenants`
- `users`
- `google_identities`
- `auth_sessions`
- `access_groups`
- `principals`
- `group_memberships`
- `roles`
- `permissions`
- `role_permissions`
- `user_role_assignments`
- `access_policies`
- `document_access_grants`
- `raci_responsibilities`

La tabla `principals` evita llaves polimórficas ambiguas. Representa sólo usuarios y grupos. No representa service accounts.

### Drive, inventario documental y metadata fiscal-contable

- `shared_drives`
- `drive_folders`
- `folder_rules`
- `clients`
- `fiscal_periods`
- `document_categories`
- `retention_policies`
- `supported_file_type_rules`
- `source_files`
- `documents`
- `document_versions`
- `document_metadata`
- `processing_decisions`

`documents` contiene columnas explícitas para filtros críticos (`client_id`, `document_category_id`, `fiscal_period_id`, `current_status`) y `document_metadata` cubre metadata variable sin alterar el esquema.

### Pipeline, extracción, OCR, layout y chunking

- `pipeline_stages`
- `retry_policies`
- `pipeline_job_definitions`
- `pipeline_job_runs`
- `job_attempts`
- `pipeline_state_transitions`
- `invalidation_events`
- `extraction_runs`
- `extracted_contents`
- `document_pages`
- `ocr_layout_runs`
- `layout_blocks`
- `extracted_tables`
- `image_assets`
- `normalization_runs`
- `normalized_texts`
- `chunking_rule_versions`
- `semantic_chunks`
- `chunk_asset_links`

Los textos crudos o normalizados completos pueden referenciarse por URI/hash. La unidad buscable real es `semantic_chunks.text`.

### Embeddings, cache e índice vectorial

- `embedding_models`
- `embedding_batch_runs`
- `embedding_cache_entries`
- `chunk_embeddings`
- `vector_indexes`
- `vector_index_entries`
- `indexing_runs`

Estas tablas guardan metadata y trazabilidad, no vectores. `vector_index_entries.external_vector_id` es el puente hacia Vertex AI Vector Search.

### Búsqueda, scoring, cache y analytics de uso

- `search_sessions`
- `search_queries`
- `search_filter_sets`
- `search_filter_set_categories`
- `search_filter_set_shared_drives`
- `query_embeddings`
- `semantic_query_cache_entries`
- `candidate_results`
- `scoring_profiles`
- `scoring_signals`
- `rerank_runs`
- `search_results`
- `search_responses`
- `result_interactions`

El cache de consultas siempre incluye `user_scope_hash` y `filter_set_hash`; así un hit de cache no puede reutilizar resultados entre usuarios o permisos distintos.

### Observabilidad, errores, configuración y evaluación

- `audit_events`
- `search_analytics_events`
- `metric_observations`
- `cost_events`
- `error_events`
- `dead_letter_records`
- `alert_events`
- `integration_endpoints`
- `api_contract_versions`
- `system_configurations`
- `evaluation_queries`
- `evaluation_query_expected_results`
- `evaluation_runs`
- `evaluation_metrics`
- `prompt_templates`
- `llm_generated_answers`
- `llm_answer_citations`

Las tablas de evaluación y LLM quedan marcadas como P2: preparan el sistema para KPIs, re-ranking y answer generation sin bloquear el MVP de búsqueda.

## ERD Mermaid

```mermaid
erDiagram
    tenants ||--o{ users : owns
    users ||--o{ google_identities : has
    users ||--o{ auth_sessions : opens
    tenants ||--o{ access_groups : owns
    users ||--o{ principals : represented_by
    access_groups ||--o{ principals : represented_by
    access_groups ||--o{ group_memberships : has
    principals ||--o{ group_memberships : member
    tenants ||--o{ roles : owns
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : included_in
    principals ||--o{ user_role_assignments : receives
    roles ||--o{ user_role_assignments : assigned
    principals ||--o{ access_policies : subject
    tenants ||--o{ shared_drives : owns
    shared_drives ||--o{ drive_folders : contains
    drive_folders ||--o{ drive_folders : parent_of
    drive_folders ||--o{ folder_rules : scoped_by
    tenants ||--o{ clients : owns
    clients ||--o{ documents : classifies
    tenants ||--o{ fiscal_periods : owns
    fiscal_periods ||--o{ documents : classifies
    document_categories ||--o{ documents : classifies
    retention_policies ||--o{ document_categories : default_for
    shared_drives ||--o{ source_files : contains
    drive_folders ||--o{ source_files : contains
    source_files ||--|| documents : represents
    documents ||--o{ document_versions : versions
    document_versions ||--o{ processing_decisions : evaluated_by
    supported_file_type_rules ||--o{ processing_decisions : applied
    documents ||--o{ document_metadata : has
    documents ||--o{ document_access_grants : secured_by
    principals ||--o{ document_access_grants : can_access
    pipeline_stages ||--o{ pipeline_job_definitions : runs
    retry_policies ||--o{ pipeline_job_definitions : uses
    pipeline_job_definitions ||--o{ pipeline_job_runs : executes
    pipeline_job_runs ||--o{ job_attempts : attempts
    pipeline_job_runs ||--o{ pipeline_state_transitions : records
    pipeline_job_runs ||--o{ invalidation_events : detects
    document_versions ||--o{ extraction_runs : extracted_by
    pipeline_job_runs ||--o{ extraction_runs : groups
    extraction_runs ||--o{ extracted_contents : produces
    document_versions ||--o{ document_pages : has
    extraction_runs ||--o{ ocr_layout_runs : may_use
    ocr_layout_runs ||--o{ layout_blocks : produces
    document_pages ||--o{ layout_blocks : contains
    document_pages ||--o{ extracted_tables : contains
    document_pages ||--o{ image_assets : contains
    extraction_runs ||--o{ normalization_runs : feeds
    normalization_runs ||--|| normalized_texts : outputs
    normalized_texts ||--o{ semantic_chunks : split_into
    chunking_rule_versions ||--o{ semantic_chunks : generated_by
    semantic_chunks ||--o{ chunk_asset_links : references
    embedding_models ||--o{ embedding_batch_runs : used_by
    pipeline_job_runs ||--o{ embedding_batch_runs : groups
    semantic_chunks ||--o{ embedding_cache_entries : cached_as
    semantic_chunks ||--o{ chunk_embeddings : embedded_as
    embedding_models ||--o{ chunk_embeddings : uses
    embedding_cache_entries ||--o{ chunk_embeddings : validates
    vector_indexes ||--o{ vector_index_entries : contains
    chunk_embeddings ||--o{ vector_index_entries : indexed_as
    semantic_chunks ||--o{ vector_index_entries : points_to
    documents ||--o{ vector_index_entries : filters_by
    pipeline_job_runs ||--o{ indexing_runs : groups
    vector_indexes ||--o{ indexing_runs : targeted_by
    users ||--o{ search_sessions : starts
    search_sessions ||--o{ search_queries : contains
    search_queries ||--|| search_filter_sets : uses
    search_filter_sets ||--o{ search_filter_set_categories : includes
    document_categories ||--o{ search_filter_set_categories : selected
    search_filter_sets ||--o{ search_filter_set_shared_drives : includes
    shared_drives ||--o{ search_filter_set_shared_drives : selected
    search_queries ||--o{ query_embeddings : embedded_as
    embedding_models ||--o{ query_embeddings : uses
    search_queries ||--o{ candidate_results : returns
    vector_index_entries ||--o{ candidate_results : raw_hit
    scoring_profiles ||--o{ rerank_runs : configures
    search_queries ||--o{ rerank_runs : reranked
    candidate_results ||--o{ scoring_signals : explained_by
    search_queries ||--o{ search_results : produces
    candidate_results ||--o{ search_results : promoted_to
    search_queries ||--|| search_responses : returns
    search_responses ||--o{ semantic_query_cache_entries : cacheable_as
    search_results ||--o{ result_interactions : receives
    users ||--o{ result_interactions : performs
    tenants ||--o{ audit_events : records
    pipeline_job_runs ||--o{ audit_events : traces
    search_queries ||--o{ audit_events : traces
    search_queries ||--o{ search_analytics_events : emits
    pipeline_stages ||--o{ metric_observations : observed_at
    pipeline_job_runs ||--o{ error_events : produces
    pipeline_stages ||--o{ error_events : occurs_at
    error_events ||--o| dead_letter_records : escalates
    tenants ||--o{ system_configurations : configures
    api_contract_versions ||--o{ search_responses : validates
    evaluation_queries ||--o{ evaluation_query_expected_results : expects
    documents ||--o{ evaluation_query_expected_results : expected_doc
    semantic_chunks ||--o{ evaluation_query_expected_results : expected_chunk
    scoring_profiles ||--o{ evaluation_runs : evaluated_with
    vector_indexes ||--o{ evaluation_runs : evaluated_against
    evaluation_runs ||--o{ evaluation_metrics : produces
    prompt_templates ||--o{ llm_generated_answers : uses
    search_queries ||--o{ llm_generated_answers : answers
    llm_generated_answers ||--o{ llm_answer_citations : cites
    search_results ||--o{ llm_answer_citations : cited_by
```

## Invariantes operativas

1. Un `source_file` activo representa un archivo de Drive; un `document` representa la unidad lógica buscable derivada de ese archivo.
2. Un `document` puede tener muchas `document_versions`, pero sólo una versión vigente.
3. Un documento eliminado en Drive pasa a `DELETED_FROM_SOURCE` y todas sus `vector_index_entries` activas deben pasar a `REMOVED`.
4. Un documento `SKIPPED_UNSUPPORTED_TYPE` se conserva para auditoría, pero no genera extracción, chunks ni vectores.
5. Un `semantic_chunk` no se indexa si no tiene un `chunk_embedding` válido para el modelo activo.
6. `chunk_embeddings` no contiene el vector; sólo metadata de generación/cache y referencia externa.
7. `vector_index_entries` no puede estar `ACTIVE` si su documento no es `is_searchable=true` o si el documento está eliminado/stale.
8. Toda búsqueda persistida debe tener usuario, sesión, filtros aplicados, hash de permisos y trazabilidad a resultados.
9. Todo resultado final debe rastrearse a `search_query -> candidate_result -> vector_index_entry -> semantic_chunk -> document -> source_file`.
10. Los secretos y service accounts no se modelan como tablas de credenciales; la identidad real vive en IAM/Secret Manager.
11. Los errores guardan mensajes seguros y referencias a logs, nunca payloads crudos sensibles.
12. Los datos flexibles van a JSONB sólo si no son filtros P0 ni llaves relacionales.

## Índices recomendados

### Filtros documentales y seguridad

- `documents(tenant_id, current_status, is_searchable)`
- `documents(tenant_id, client_id, document_category_id, fiscal_period_id)`
- `source_files(tenant_id, drive_file_id)` único
- `source_files(tenant_id, modified_time)`
- `drive_folders(shared_drive_id, path)`
- `document_access_grants(principal_id, document_id, access_level)`
- `document_metadata(document_id, key)`
- `document_metadata(key, value_text)` para metadata filtrable frecuente

### Pipeline e invalidación

- `pipeline_job_runs(job_definition_id, status, started_at desc)`
- `job_attempts(job_run_id, entity_type, entity_id, attempt_number)`
- `pipeline_state_transitions(entity_type, entity_id, created_at desc)`
- `invalidation_events(entity_type, entity_id, created_at desc)`
- `error_events(correlation_id)`
- `dead_letter_records(severity, next_action, last_seen_at desc)`

### Chunking, embeddings e índice

- `semantic_chunks(document_id, status, ordinal)`
- `semantic_chunks(content_hash)`
- `embedding_cache_entries(cache_key)` único
- `chunk_embeddings(chunk_id, embedding_model_id, content_hash)` parcial para activos
- `vector_index_entries(vector_index_id, external_vector_id)` único
- `vector_index_entries(document_id, status)`
- `vector_index_entries(chunk_id, status)`

### Búsqueda y analytics

- `search_queries(user_id, created_at desc)`
- `search_queries(query_hash, created_at desc)`
- `semantic_query_cache_entries(cache_key, status, valid_until)`
- `candidate_results(search_query_id, rank_raw)`
- `search_results(search_query_id, rank_final)` único
- `search_responses(search_query_id)` único
- `result_interactions(search_result_id, occurred_at desc)`
- `audit_events(tenant_id, timestamp desc)`

## Particionamiento sugerido

No es obligatorio para MVP, pero sí conveniente cuando haya volumen:

- `audit_events` por mes.
- `search_analytics_events` por mes.
- `metric_observations` por mes o por ventana agregada.
- `cost_events` por mes.
- `pipeline_state_transitions` por trimestre si la ingesta crece.

## P0 / P1 / P2

### P0 — imprescindible para que el sistema funcione

Seguridad mínima, inventario Drive, documentos/versiones, permisos efectivos, pipeline, extracción básica, chunks, embeddings metadata, vector index entries, búsqueda, filtros, resultados, auditoría, errores y dead-letter.

### P1 — mejora operativa y calidad

RACI, retención formal, OCR/layout detallado, tablas/imágenes extraídas, scoring profiles, interacciones de resultado, analytics, métricas/costos, alertas y contratos versionados.

### P2 — evaluación y RAG futuro

Evaluación IR, métricas comparativas, prompt templates, respuestas LLM generadas y citas por resultado.

## Notas de implementación con Prisma/PostgreSQL

- Usar UUIDs generados por `gen_random_uuid()`.
- Las partial unique indexes y algunos CHECKs deben ir en migraciones SQL raw si Prisma no los expresa directamente.
- Usar `jsonb` sólo en campos variables; filtros P0 deben tener columna propia.
- No habilitar `pgvector`; la integración vectorial se resuelve por `vector_index_entries.external_vector_id`.
- Considerar `pg_trgm` o full text search sólo para fallback/hybrid textual, no para embeddings.
- Las tablas de eventos pueden moverse a particiones sin cambiar contratos de aplicación.

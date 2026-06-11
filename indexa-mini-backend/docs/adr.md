# Indexa Mini - Architecture Decision Records

## ADR-001 - Semantic Indexing Pattern como patrón principal

Status: Accepted

Decisión: Indexa Mini usa Semantic Indexing Pattern como patrón base, combinado con Metadata-Oriented Retrieval, preparación para Hybrid Search, Reranking y Multi-Modal RAG.

Rationale: El caso requiere buscar documentación fiscal-contable dispersa por significado, pero sin perder filtros estrictos por cliente, ejercicio, tipo documental y permisos. La indexación semántica resuelve recuperación por intención; la metadata relacional resuelve seguridad, trazabilidad y precisión operacional.

Consecuencias:

- Se separa el vector index de la metadata operacional.
- Todo resultado debe rastrearse a chunk, documento y archivo Drive.
- El re-ranking queda preparado por diseño, no requerido para MVP P0.

## ADR-002 - GCP serverless con Cloud Run y Cloud Run Jobs

Status: Accepted

Decisión: La orquestación se implementa con Search API en Cloud Run y jobs independientes en Cloud Run Jobs para discovery, extraction, chunking, embeddings e indexing.

Rationale: El pipeline del playbook exige etapas aislables, retries, observabilidad, costos controlados y escalamiento por etapa. Serverless reduce operación inicial y permite evolucionar hacia colas/workflows si el volumen lo requiere.

Consecuencias:

- Cada job debe tener correlation_id, retry policy y dead-letter.
- La comunicación entre etapas se persiste en PostgreSQL como estado operacional.
- No se asume ejecución monolítica.

## ADR-003 - Google Drive como fuente de verdad de archivos

Status: Accepted

Decisión: Los archivos originales no se copian a PostgreSQL. Google Drive conserva PDFs, Docs, Office, imágenes y versiones fuente.

Rationale: La fuente empresarial de documentos ya es Drive. Duplicar binarios aumenta riesgo de seguridad, costo y desalineación de permisos.

Consecuencias:

- PostgreSQL guarda drive_file_id, ruta, checksum, modified_time, web_view_link y snapshots mínimos.
- La invalidación se basa en checksum, modified_time, eliminación y permisos.
- La respuesta al usuario conserva link Drive como evidencia.

## ADR-004 - PostgreSQL como source of truth operacional, sin secretos ni vectores

Status: Accepted

Decisión: PostgreSQL guarda metadata, estados, chunks, permisos efectivos, cache metadata, auditoría y analytics. No guarda embedding arrays, tokens OAuth, refresh tokens, JSON keys ni service accounts.

Rationale: PostgreSQL es ideal para integridad, trazabilidad, filtros, auditoría y consultas relacionales. Los vectores y secretos pertenecen a servicios especializados.

Consecuencias:

- No se usa pgvector en P0.
- La identidad técnica real vive en IAM/Cloud Logging.
- Las sesiones guardan hashes/subject/expiración/revocación, nunca tokens.

## ADR-005 - Vertex AI Embeddings y Vertex AI Vector Search

Status: Accepted

Decisión: Vertex AI Embeddings genera embeddings y Vertex AI Vector Search aloja el índice vectorial distribuido.

Rationale: El proyecto está orientado a GCP y requiere indexación semántica distribuida, bulk indexing, metadata indexing y búsquedas con baja latencia.

Consecuencias:

- chunk_embeddings sólo guarda metadata: modelo, dimensión, hash, batch, estado.
- vector_index_entries.external_vector_id conecta PostgreSQL con Vertex AI Vector Search.
- La dimensión del embedding es una invariant de indexación.

## ADR-006 - Document AI condicional para OCR/layout/multimodalidad

Status: Accepted

Decisión: Document AI se usa sólo cuando el documento requiere OCR, layout avanzado o extracción de tablas/imágenes.

Rationale: OCR/layout agrega costo y latencia. Usarlo condicionalmente permite cubrir PDFs escaneados y multimodalidad sin penalizar documentos con texto extraíble.

Consecuencias:

- ExtractionCoordinator decide parser local vs Document AI.
- OCR confidence, bloques, tablas e imágenes quedan trazados como metadata/componentes, no como binarios en DB.
- Chunks pueden ligarse a tablas/imágenes vía chunk_asset_links.

## ADR-007 - Cache por hash, modelo, reglas, filtros y user_scope

Status: Accepted

Decisión: El cache de embeddings usa content_hash + embedding_model + chunking_rules_version. El semantic query cache usa normalized_query_hash + filter_set_hash + user_scope_hash.

Rationale: La seguridad y exactitud dependen de no reutilizar resultados entre usuarios o filtros distintos. La invalidación debe ser determinista.

Consecuencias:

- Cambios de contenido, reglas, modelo o permisos invalidan entradas.
- Redis es opcional como acelerador; PostgreSQL conserva metadata trazable.
- Cache hit/miss se mide como KPI operativo.

## ADR-008 - Seguridad por permisos efectivos en aplicación y PostgreSQL

Status: Accepted

Decisión: P0 aplica seguridad mediante permisos efectivos materializados y filtros obligatorios en Search API/PostgreSQL. RLS se deja fuera del alcance inicial.

Rationale: El principal riesgo es fuga por cache o resultados vectoriales. Materializar permisos por documento y aplicar filtros antes de responder reduce riesgo y simplifica MVP.

Consecuencias:

- Search API nunca responde candidatos sin hidratarlos/validarlos contra PostgreSQL.
- El cache incluye user_scope_hash.
- RLS puede evaluarse como hardening P1/P2.

## ADR-009 - Observabilidad, auditoría y dead-letter como parte del core

Status: Accepted

Decisión: Audit events, metrics, error_events y dead_letter_records son P0 para pipeline y búsqueda.

Rationale: El pipeline trabaja con integraciones externas, retries y batches. Sin evidencia por correlation_id no se puede operar ni depurar con seguridad.

Consecuencias:

- Cada transición crítica emite audit_event.
- Todo error tiene safe_error_message y raw_error_ref, no payload sensible.
- Los batches deben aislar fallos por documento/chunk.

## ADR-010 - C4 hasta nivel 3 como contrato arquitectónico

Status: Accepted

Decisión: PVTT-256 se cierra con C4 nivel 1 System Context, nivel 2 Containers y nivel 3 Components para Search API y Pipeline Jobs.

Rationale: El task es de diseño arquitectónico. C4 L1-L3 entrega suficiente claridad para frontend, backend, DB, AI, seguridad, infra y observabilidad sin bajar a clases/código.

Consecuencias:

- Nivel 4 queda fuera de alcance.
- Los diagramas se versionan como Mermaid y pueden migrarse a PlantUML/C4-PlantUML si se requiere.

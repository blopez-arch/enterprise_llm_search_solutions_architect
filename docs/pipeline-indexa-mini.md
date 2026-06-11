docs/architecture/pipeline-indexa-mini.md

# Pipeline end-to-end de Indexa Mini

## Jira

- Epic: PVTT-181 — Indexa Mini: buscador semántico documental para despacho contable-fiscal
- Parent Story: PVTT-252
- Task: PVTT-255

## Objetivo

Documentar el pipeline técnico end-to-end de Indexa Mini para transformar documentos almacenados en Google Drive en resultados de búsqueda semántica trazables, filtrables y observables.

El pipeline cubre:

1. Descubrimiento de documentos en Google Drive.
2. Inventario y persistencia de metadata.
3. Extracción de texto, OCR y layout.
4. Normalización.
5. Chunking semántico.
6. Generación de embeddings.
7. Cache e invalidación.
8. Indexación en Vertex AI Vector Search.
9. Búsqueda semántica.
10. Scoring y preparación para re-ranking.
11. Observabilidad, auditoría y analytics.

## Alcance

Este documento define la arquitectura funcional del pipeline, sus estados, contratos mínimos, dependencias, errores, retries, modelo de datos y evidencia esperada.

No implementa código productivo.

## Diagrama end-to-end

```mermaid
flowchart TD
    A[Google Drive Shared Drive indexa] --> B[Discovery Job]
    B --> C[Document Inventory]
    C --> D{Tipo de archivo soportado?}

    D -- No --> D1[Marcar SKIPPED_UNSUPPORTED_TYPE]
    D -- Sí --> E[Extraction Job]

    E --> F{Requiere OCR/Layout?}
    F -- Sí --> G[Document AI OCR/Layout]
    F -- No --> H[Text Extractor]

    G --> I[Normalized Document Text]
    H --> I

    I --> J[Semantic Chunking]
    J --> K[Chunk Store PostgreSQL]

    K --> L{Embedding cache válido?}
    L -- Sí --> M[Reuse Cached Embedding]
    L -- No --> N[Vertex AI Embeddings]

    N --> O[Embedding Store Metadata]
    M --> O

    O --> P[Bulk Indexing Job]
    P --> Q[Vertex AI Vector Search]

    R[User Search Query] --> S[Search API Cloud Run]
    S --> T[Query Normalization]
    T --> U{Semantic query cache hit?}
    U -- Sí --> V[Cached Query Result]
    U -- No --> W[Query Embedding Vertex AI]

    W --> Q
    Q --> X[Candidate Results]
    X --> Y[Metadata Filters PostgreSQL]
    Y --> Z[Scoring / Reranking Prep]
    Z --> AA[Search Response]

    AA --> AB[Frontend Results]
    AA --> AC[Search Analytics]
    B --> AD[Audit Events]
    E --> AD
    P --> AD
    S --> AD
```

## Tabla de etapas del pipeline

| #   | Etapa                                 | Input                                                                       | Output                                                                                                                               | Responsable técnico          | Estados principales                                             | Dependencias                                                        | Evidencia esperada                                                                                  |
| --- | ------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1   | Discovery de Drive                    | Shared Drive `indexa`, service account, configuración de carpetas raíz      | Lista de archivos detectados con `driveFileId`, ruta, nombre, MIME type, tamaño, `modifiedTime`, checksum disponible y metadata base | Cloud Run Job de discovery   | `DISCOVERED`, `DELETED_FROM_SOURCE`                             | Google Drive API, Secret Manager, PostgreSQL                        | Log de ejecución, conteo de archivos detectados, archivos nuevos, modificados y eliminados          |
| 2   | Inventario documental                 | Archivos detectados en Drive                                                | Registros persistidos/actualizados en tabla `documents` y relación con carpetas/permisos                                             | Backend job + Prisma         | `DISCOVERED`, `STALE`                                           | PostgreSQL, Prisma                                                  | Registros creados/actualizados, diff por checksum/modifiedTime, audit event por documento           |
| 3   | Clasificación de soporte              | Documento inventariado, MIME type, extensión, tamaño y reglas de soporte    | Decisión: procesable, requiere OCR, omitido o rechazado                                                                              | Backend job                  | `QUEUED_FOR_EXTRACTION`, `SKIPPED_UNSUPPORTED_TYPE`             | Tabla de reglas de tipos soportados                                 | Lista de documentos omitidos con razón, lista de documentos enviados a extracción                   |
| 4   | Extracción de texto                   | Documento procesable, link/ID de Drive, metadata                            | Texto bruto extraído, metadata técnica de extracción, páginas detectadas                                                             | Extraction Job               | `EXTRACTING`, `EXTRACTED`, `EXTRACTION_FAILED`                  | Google Drive API, parsers de PDF/Docs/Office, Document AI si aplica | Texto extraído, número de páginas, extractor usado, errores recuperables/no recuperables            |
| 5   | OCR y layout                          | PDFs escaneados, imágenes o documentos con bajo texto extraíble             | Texto OCR, bloques de layout, tablas detectadas, coordenadas si aplica                                                               | Extraction Job + Document AI | `EXTRACTING`, `EXTRACTED`, `EXTRACTION_FAILED`                  | Document AI, Cloud Storage temporal si se requiere                  | Resultado OCR, confianza promedio, páginas procesadas, costo aproximado                             |
| 6   | Normalización                         | Texto bruto u OCR, metadata del documento                                   | Texto normalizado UTF-8, ruido removido, estructura base preservada                                                                  | Backend job                  | `EXTRACTED`, `QUEUED_FOR_CHUNKING`                              | Librerías de normalización, reglas internas                         | Conteo de caracteres antes/después, advertencias de limpieza, hash de contenido normalizado         |
| 7   | Chunking semántico                    | Texto normalizado, metadata, reglas de chunk size/overlap                   | Chunks persistidos con orden, offsets, título/contexto, referencia al documento original                                             | Chunking Job                 | `CHUNKING`, `CHUNKED`                                           | PostgreSQL, Prisma, reglas de chunking                              | Número de chunks por documento, tamaño promedio, chunks vacíos descartados                          |
| 8   | Chunking multi-modal                  | Texto normalizado, tablas, imágenes, layout OCR                             | Chunks enriquecidos con relación texto-tabla-imagen cuando aplique                                                                   | Chunking Job                 | `CHUNKING`, `CHUNKED`                                           | Document AI, metadata layout, PostgreSQL                            | Chunks multi-modales identificados, relación con página/sección, evidencia de tabla/imagen asociada |
| 9   | Validación de cache de embeddings     | Chunks generados, hash de contenido, modelo de embedding, versión de reglas | Decisión: reutilizar embedding o generar nuevo                                                                                       | Embedding Job                | `QUEUED_FOR_EMBEDDING`, `EMBEDDED`, `STALE`                     | PostgreSQL, tabla de embeddings/cache                               | Cache hit/miss por chunk, razón de invalidación, modelo/version usado                               |
| 10  | Generación de embeddings              | Chunks sin embedding válido                                                 | Embeddings generados y metadata de costo/tokens/lote                                                                                 | Embedding Job                | `EMBEDDING`, `EMBEDDED`, `EMBEDDING_FAILED`                     | Vertex AI Embeddings, Secret Manager, Cloud Logging                 | Batch size, latencia, errores, costo estimado, conteo de embeddings exitosos/fallidos               |
| 11  | Persistencia de embeddings metadata   | Embeddings generados o reutilizados                                         | Metadata persistida: `embeddingId`, `chunkId`, modelo, dimensión, hash, versión                                                      | Backend job + Prisma         | `EMBEDDED`                                                      | PostgreSQL, Prisma                                                  | Registros de embeddings actualizados, trazabilidad chunk-documento                                  |
| 12  | Bulk indexing                         | Chunks embebidos, metadata filtrable, IDs vectoriales                       | Vectores y metadata indexados en Vertex AI Vector Search                                                                             | Indexing Job                 | `QUEUED_FOR_INDEXING`, `INDEXING`, `INDEXED`, `INDEXING_FAILED` | Vertex AI Vector Search, PostgreSQL                                 | Conteo indexado, lote, latencia, errores por vector, confirmación de índice                         |
| 13  | Invalidación documental               | Cambio en `modifiedTime`, checksum, eliminación o cambio de reglas/modelo   | Documento/chunks marcados como stale o eliminados lógicamente                                                                        | Discovery/Inventory Job      | `STALE`, `DELETED_FROM_SOURCE`                                  | Google Drive API, PostgreSQL, Vector Search                         | Lista de documentos invalidados, razón de invalidación, acciones pendientes                         |
| 14  | Búsqueda semántica                    | Query del usuario, filtros, permisos y metadata fiscal/contable             | Query normalizada y lista de candidatos semánticos                                                                                   | Search API Cloud Run         | N/A runtime                                                     | Frontend, Backend API, Vertex AI Embeddings, Vector Search          | Log de búsqueda, correlation ID, filtros aplicados, latencia total                                  |
| 15  | Cache semántica de consultas          | Query normalizada, filtros, usuario/rol, ventana de validez                 | Resultado reutilizado o nueva búsqueda ejecutada                                                                                     | Search API Cloud Run         | N/A runtime                                                     | PostgreSQL/Redis opcional, reglas de cache                          | Cache hit/miss, TTL aplicado, razón de bypass                                                       |
| 16  | Metadata filtering                    | Candidatos del índice vectorial, permisos, metadata de documentos           | Resultados filtrados por tipo documental, cliente, ejercicio, categoría, acceso                                                      | Search API + PostgreSQL      | N/A runtime                                                     | PostgreSQL, Prisma, modelo de permisos                              | Filtros aplicados, candidatos antes/después, casos sin acceso                                       |
| 17  | Scoring y preparación para re-ranking | Resultados candidatos, semantic score, metadata score, señales textuales    | Lista ordenada preliminar con score explicable                                                                                       | Search API                   | N/A runtime                                                     | Vertex AI Vector Search, PostgreSQL                                 | Score por resultado, señales usadas, top K final                                                    |
| 18  | Respuesta al frontend                 | Resultados rankeados, snippets, metadata, link Drive                        | Respuesta JSON con snippet, ruta, score, metadata fiscal/contable y link original                                                    | Search API Cloud Run         | N/A runtime                                                     | `@indexa/contracts`, Frontend React/Vite                            | Payload validado contra contrato, ejemplo de respuesta, manejo de resultado vacío                   |
| 19  | Auditoría                             | Eventos del pipeline y búsquedas                                            | Audit events persistidos con actor, acción, recurso, correlation ID y timestamp                                                      | Backend/API/Jobs             | Todos los estados relevantes                                    | PostgreSQL, Cloud Logging                                           | Eventos por documento/job/búsqueda, trazabilidad por correlation ID                                 |
| 20  | Analytics y observabilidad            | Logs, métricas, búsquedas, errores, latencias                               | Métricas operativas y search analytics                                                                                               | Backend/API/Jobs             | N/A runtime                                                     | Cloud Logging, Cloud Monitoring, PostgreSQL                         | Latencia por etapa, errores por integración, queries frecuentes, búsquedas sin resultado            |

## Decisiones operativas

1. El pipeline se separa en jobs independientes para permitir retries, aislamiento de fallas y trazabilidad por etapa.
2. PostgreSQL conserva metadata operacional, estados, auditoría y analytics; Vertex AI Vector Search conserva el índice vectorial principal.
3. Document AI se usa de forma condicional, sólo cuando el documento requiere OCR, layout o extracción avanzada.
4. La invalidación se basa en cambios de archivo, checksum, `modifiedTime`, eliminación de origen, cambio de modelo de embedding o cambio de reglas de chunking.
5. La búsqueda debe devolver siempre evidencia trazable al documento original: snippet, ruta, metadata, score y link de Drive.

## Estados y transiciones del pipeline

El pipeline maneja estados a nivel de documento/chunk/job para permitir trazabilidad, retries, invalidación y observabilidad.  
Los estados no representan pantallas de usuario; representan el avance operativo del documento dentro del sistema.

### Tabla de estados

| Estado                     | Nivel           | Significado                                                          | Condición de entrada                                                                           | Condición de salida                                                            | Estado terminal        |
| -------------------------- | --------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------- |
| `DISCOVERED`               | Documento       | El archivo fue detectado en Google Drive y registrado en inventario. | Discovery identifica archivo nuevo o existente.                                                | El archivo se clasifica como procesable, omitido, eliminado o stale.           | No                     |
| `QUEUED_FOR_EXTRACTION`    | Documento/Job   | El documento está listo para extracción.                             | Tipo soportado y metadata mínima válida.                                                       | Inicia job de extracción.                                                      | No                     |
| `EXTRACTING`               | Documento/Job   | Se está extrayendo contenido del documento.                          | Worker toma el documento de la cola.                                                           | Extracción exitosa o fallida.                                                  | No                     |
| `EXTRACTED`                | Documento       | El documento tiene texto bruto, OCR o layout disponible.             | Extracción completada.                                                                         | Pasa a normalización/chunking.                                                 | No                     |
| `EXTRACTION_FAILED`        | Documento/Job   | Falló la extracción.                                                 | Error en parser, Drive API, Document AI o archivo corrupto.                                    | Retry, dead-letter o marcado como no procesable.                               | No                     |
| `QUEUED_FOR_CHUNKING`      | Documento       | El documento extraído está listo para chunking.                      | Texto normalizado disponible.                                                                  | Inicia chunking.                                                               | No                     |
| `CHUNKING`                 | Documento/Job   | Se están generando chunks semánticos.                                | Worker toma documento para chunking.                                                           | Chunks creados o falla de chunking.                                            | No                     |
| `CHUNKED`                  | Documento/Chunk | Chunks generados y persistidos.                                      | Chunking exitoso.                                                                              | Chunks pasan a validación de cache/embeddings.                                 | No                     |
| `QUEUED_FOR_EMBEDDING`     | Chunk/Job       | Chunks listos para generar o reutilizar embeddings.                  | Chunks sin embedding válido o marcados como stale.                                             | Inicia validación/generación de embeddings.                                    | No                     |
| `EMBEDDING`                | Chunk/Job       | Se están generando embeddings.                                       | Worker toma batch de chunks.                                                                   | Embeddings generados, reutilizados o fallidos.                                 | No                     |
| `EMBEDDED`                 | Chunk           | Chunk tiene embedding válido asociado a modelo y versión.            | Embedding generado o cache hit válido.                                                         | Pasa a indexación.                                                             | No                     |
| `EMBEDDING_FAILED`         | Chunk/Job       | Falló la generación de embeddings.                                   | Error de Vertex AI, timeout, límite de cuota o payload inválido.                               | Retry, ajuste de batch o dead-letter.                                          | No                     |
| `QUEUED_FOR_INDEXING`      | Chunk/Documento | Chunks embebidos listos para indexarse.                              | Embeddings válidos y metadata lista.                                                           | Inicia bulk indexing.                                                          | No                     |
| `INDEXING`                 | Chunk/Job       | Se están enviando vectores y metadata a Vertex AI Vector Search.     | Worker toma lote para indexación.                                                              | Indexación exitosa o fallida.                                                  | No                     |
| `INDEXED`                  | Documento/Chunk | Documento/chunk disponible para búsqueda semántica.                  | Vertex AI Vector Search confirma indexación.                                                   | Puede pasar a `STALE` o `DELETED_FROM_SOURCE` si cambia el origen.             | Sí, hasta invalidación |
| `INDEXING_FAILED`          | Chunk/Job       | Falló la indexación vectorial.                                       | Error en Vector Search, batch inválido o metadata inconsistente.                               | Retry, rearmado de batch o dead-letter.                                        | No                     |
| `STALE`                    | Documento/Chunk | El contenido, metadata, embedding o índice ya no es confiable.       | Cambio en Drive, checksum, `modifiedTime`, reglas de chunking, modelo de embedding o permisos. | Se reencola desde extracción, chunking, embedding o indexación según la razón. | No                     |
| `DELETED_FROM_SOURCE`      | Documento       | El archivo ya no existe o ya no es accesible en Drive.               | Discovery no encuentra archivo previamente registrado o Drive reporta eliminación.             | Se elimina/inhabilita del índice y se conserva auditoría.                      | Sí                     |
| `SKIPPED_UNSUPPORTED_TYPE` | Documento       | Archivo omitido porque no cumple reglas de soporte.                  | MIME type, tamaño, extensión o política no soportada.                                          | Sólo cambia si cambian reglas de soporte o el archivo cambia.                  | Sí, hasta revalidación |

### Reglas generales de transición

1. Todo documento nuevo entra por `DISCOVERED`.
2. Un documento sólo puede pasar a extracción si tiene metadata mínima válida: `driveFileId`, nombre, MIME type, ruta, timestamps y permisos base.
3. Un documento sin tipo soportado no falla: se marca como `SKIPPED_UNSUPPORTED_TYPE`.
4. Las fallas recuperables deben conservar intento, error, timestamp, integración afectada y próximo retry.
5. Las fallas no recuperables deben enviarse a dead-letter o quedar marcadas para revisión manual.
6. Un documento `INDEXED` no se reprocesa salvo que sea marcado como `STALE`.
7. `STALE` no es un error; es una señal de invalidación controlada.
8. Si el archivo desaparece de Drive, el documento pasa a `DELETED_FROM_SOURCE` y debe retirarse del índice semántico.
9. Los estados de búsqueda runtime no modifican el estado documental, pero sí generan audit events y search analytics.
10. Cada transición debe registrar `correlationId`, `jobRunId`, timestamp y actor técnico.

### Diagrama de transiciones

```mermaid
stateDiagram-v2
    [*] --> DISCOVERED

    DISCOVERED --> SKIPPED_UNSUPPORTED_TYPE: tipo no soportado
    DISCOVERED --> DELETED_FROM_SOURCE: archivo eliminado/no accesible
    DISCOVERED --> QUEUED_FOR_EXTRACTION: tipo soportado

    QUEUED_FOR_EXTRACTION --> EXTRACTING: worker inicia extracción
    EXTRACTING --> EXTRACTED: extracción exitosa
    EXTRACTING --> EXTRACTION_FAILED: error de extracción

    EXTRACTION_FAILED --> QUEUED_FOR_EXTRACTION: retry recuperable
    EXTRACTION_FAILED --> SKIPPED_UNSUPPORTED_TYPE: archivo no procesable
    EXTRACTION_FAILED --> [*]: dead-letter/revisión manual

    EXTRACTED --> QUEUED_FOR_CHUNKING: texto normalizado disponible
    QUEUED_FOR_CHUNKING --> CHUNKING: worker inicia chunking
    CHUNKING --> CHUNKED: chunks generados

    CHUNKED --> QUEUED_FOR_EMBEDDING: chunks requieren embedding
    QUEUED_FOR_EMBEDDING --> EMBEDDING: worker inicia batch
    EMBEDDING --> EMBEDDED: embedding generado/cache válido
    EMBEDDING --> EMBEDDING_FAILED: error de embedding

    EMBEDDING_FAILED --> QUEUED_FOR_EMBEDDING: retry recuperable
    EMBEDDING_FAILED --> [*]: dead-letter/revisión manual

    EMBEDDED --> QUEUED_FOR_INDEXING: listo para índice vectorial
    QUEUED_FOR_INDEXING --> INDEXING: worker inicia bulk indexing
    INDEXING --> INDEXED: índice confirmado
    INDEXING --> INDEXING_FAILED: error de indexación

    INDEXING_FAILED --> QUEUED_FOR_INDEXING: retry recuperable
    INDEXING_FAILED --> [*]: dead-letter/revisión manual

    INDEXED --> STALE: cambio en Drive, checksum, permisos, modelo o reglas
    STALE --> QUEUED_FOR_EXTRACTION: cambió contenido/documento
    STALE --> QUEUED_FOR_CHUNKING: cambió regla de chunking
    STALE --> QUEUED_FOR_EMBEDDING: cambió modelo/cache embedding
    STALE --> QUEUED_FOR_INDEXING: cambió metadata indexable

    INDEXED --> DELETED_FROM_SOURCE: archivo eliminado del origen
    DELETED_FROM_SOURCE --> [*]
    SKIPPED_UNSUPPORTED_TYPE --> [*]
```

### Estados por entidad

| Entidad               | Estados aplicables                                                                                                                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Document`            | `DISCOVERED`, `QUEUED_FOR_EXTRACTION`, `EXTRACTING`, `EXTRACTED`, `EXTRACTION_FAILED`, `QUEUED_FOR_CHUNKING`, `CHUNKING`, `CHUNKED`, `INDEXED`, `STALE`, `DELETED_FROM_SOURCE`, `SKIPPED_UNSUPPORTED_TYPE` |
| `Chunk`               | `CHUNKED`, `QUEUED_FOR_EMBEDDING`, `EMBEDDING`, `EMBEDDED`, `EMBEDDING_FAILED`, `QUEUED_FOR_INDEXING`, `INDEXING`, `INDEXED`, `STALE`                                                                      |
| `PipelineJob`         | `QUEUED`, `RUNNING`, `SUCCEEDED`, `FAILED`, `RETRYING`, `DEAD_LETTERED`, `CANCELLED`                                                                                                                       |
| `SearchQuery`         | No modifica estados documentales; genera analytics, audit events y cache events                                                                                                                            |
| `EmbeddingCacheEntry` | `VALID`, `STALE`, `INVALIDATED`, `EXPIRED`                                                                                                                                                                 |
| `VectorIndexEntry`    | `ACTIVE`, `STALE`, `REMOVED`, `INDEXING_FAILED`                                                                                                                                                            |

### Invariantes operativas

- Un `Document` puede tener muchos `Chunk`.
- Un `Chunk` debe pertenecer a un solo `Document`.
- Un `Chunk` no debe indexarse si no tiene embedding válido.
- Un embedding válido debe registrar modelo, dimensión, hash de contenido y versión de reglas.
- Un documento `DELETED_FROM_SOURCE` no debe aparecer en resultados de búsqueda.
- Un documento `SKIPPED_UNSUPPORTED_TYPE` debe conservarse en inventario para auditoría, pero no pasa a extracción.
- Un resultado de búsqueda debe poder rastrearse hasta `Document`, `Chunk`, `VectorIndexEntry`, `SearchQuery` y `AuditEvent`.
- Todo error debe conservar integración afectada, mensaje seguro, código técnico, intento y decisión de retry.

## Matriz de errores, retries y dead-letter

El pipeline debe distinguir entre errores recuperables, errores no recuperables y errores que requieren revisión manual.  
El objetivo no es ocultar fallas, sino permitir que cada documento, chunk o job tenga una decisión operativa clara: reintentar, invalidar, omitir, corregir o enviar a dead-letter.

### Principios de manejo de errores

1. Todo error debe quedar asociado a `correlationId`, `jobRunId`, entidad afectada y etapa del pipeline.
2. Todo retry debe registrar número de intento, timestamp, integración afectada y próxima acción.
3. Los errores transitorios se reintentan con backoff.
4. Los errores permanentes no deben generar retries infinitos.
5. Los errores por contenido no procesable deben quedar trazados, pero no deben bloquear el resto del pipeline.
6. Un fallo parcial por documento o chunk no debe detener el batch completo si puede aislarse.
7. Todo documento enviado a dead-letter debe conservar suficiente evidencia para diagnóstico.
8. Ningún documento con error debe aparecer como `INDEXED` si no completó embeddings e indexación correctamente.

### Política general de retry

| Tipo de error                      |         Retry | Estrategia                                 | Máximo sugerido | Resultado si agota intentos                  |
| ---------------------------------- | ------------: | ------------------------------------------ | --------------: | -------------------------------------------- |
| Timeout transitorio                |            Sí | Exponential backoff con jitter             |               3 | Dead-letter o revisión manual                |
| Rate limit / quota temporal        |            Sí | Backoff más largo y reducción de batch     |               5 | Pausar job y alertar                         |
| Error de autenticación             | No automático | Requiere revisión de credenciales/permisos |               0 | Dead-letter operativo                        |
| Archivo corrupto                   |            No | Marcar como no procesable                  |               0 | Revisión manual o `SKIPPED_UNSUPPORTED_TYPE` |
| MIME type no soportado             |            No | Omitir controladamente                     |               0 | `SKIPPED_UNSUPPORTED_TYPE`                   |
| Payload inválido                   |       Depende | Corregir normalización o reducir batch     |             1-2 | Dead-letter                                  |
| Error de base de datos transitorio |            Sí | Retry corto con backoff                    |               3 | Pausar job y alertar                         |
| Error de contrato/schema           | No automático | Requiere corrección de código/contrato     |               0 | Dead-letter técnico                          |
| Error de indexación parcial        |            Sí | Reintentar sólo elementos fallidos         |               3 | Dead-letter por vector/chunk                 |
| Documento eliminado en origen      |            No | Invalidar y retirar del índice             |               0 | `DELETED_FROM_SOURCE`                        |

### Matriz por integración

| Integración / componente | Error esperado               |   Recuperable | Acción inmediata                                              | Retry               | Estado resultante                                     | Evidencia requerida                                     |
| ------------------------ | ---------------------------- | ------------: | ------------------------------------------------------------- | ------------------- | ----------------------------------------------------- | ------------------------------------------------------- |
| Google Drive API         | Timeout al listar archivos   |            Sí | Reintentar discovery                                          | Backoff 3 intentos  | `DISCOVERED` si recupera; job `FAILED` si agota       | `driveFolderId`, endpoint, intento, latency, error code |
| Google Drive API         | Rate limit / quota           |            Sí | Pausar lote y reintentar con backoff mayor                    | Hasta 5 intentos    | Job `RETRYING`; si agota, dead-letter operativo       | Quota error, batch size, timestamp, próxima ventana     |
| Google Drive API         | Archivo no encontrado        |            No | Marcar documento como eliminado                               | No                  | `DELETED_FROM_SOURCE`                                 | `driveFileId`, último estado conocido, timestamp        |
| Google Drive API         | Permiso denegado             |       Parcial | Verificar si es cambio de permisos o error de service account | 1 intento           | `STALE` o dead-letter operativo                       | `driveFileId`, permiso esperado, actor técnico          |
| Google Drive API         | Metadata incompleta          |       Parcial | Registrar warning y completar si es posible                   | 1 intento           | `DISCOVERED` o dead-letter                            | Campos faltantes, documento afectado                    |
| Parser local             | PDF corrupto                 |            No | Detener extracción del documento                              | No                  | `EXTRACTION_FAILED`                                   | MIME type, tamaño, parser usado, error seguro           |
| Parser local             | Documento con texto vacío    |       Parcial | Enviar a OCR si aplica                                        | 1 transición a OCR  | `EXTRACTING` vía Document AI o `EXTRACTION_FAILED`    | Caracteres extraídos, páginas detectadas                |
| Parser local             | Archivo demasiado grande     | No automático | Omitir o enviar a estrategia especial futura                  | No                  | `SKIPPED_UNSUPPORTED_TYPE`                            | Tamaño, límite configurado, política aplicada           |
| Document AI              | Timeout de OCR               |            Sí | Reintentar OCR                                                | Backoff 3 intentos  | `EXTRACTED` si recupera; `EXTRACTION_FAILED` si agota | Processor ID, páginas, intento, latency                 |
| Document AI              | Error por formato inválido   |            No | Marcar extracción fallida                                     | No                  | `EXTRACTION_FAILED`                                   | MIME type, página, error code                           |
| Document AI              | Baja confianza OCR           |       Parcial | Continuar con warning o marcar revisión según umbral          | No automático       | `EXTRACTED` con warning o `EXTRACTION_FAILED`         | Confianza promedio, páginas afectadas                   |
| Normalización            | Encoding inválido            |       Parcial | Intentar normalización segura UTF-8                           | 1 intento           | `QUEUED_FOR_CHUNKING` o `EXTRACTION_FAILED`           | Hash original, encoding detectado                       |
| Normalización            | Texto queda vacío            |            No | Marcar fallo de extracción/normalización                      | No                  | `EXTRACTION_FAILED`                                   | Longitud antes/después, reglas aplicadas                |
| Chunking                 | Chunk demasiado grande       |            Sí | Recalcular con menor tamaño o overlap                         | 1-2 intentos        | `CHUNKED` o dead-letter técnico                       | Chunk size, regla usada, documento                      |
| Chunking                 | No se generan chunks         | No automático | Revisar texto normalizado                                     | No                  | `EXTRACTION_FAILED` o dead-letter                     | Texto normalizado hash, longitud                        |
| Vertex AI Embeddings     | Timeout                      |            Sí | Reintentar batch                                              | Backoff 3 intentos  | `EMBEDDED` o `EMBEDDING_FAILED`                       | Batch ID, chunk IDs, latency                            |
| Vertex AI Embeddings     | Rate limit / quota           |            Sí | Reducir batch y reintentar                                    | Hasta 5 intentos    | `RETRYING`; si agota, dead-letter operativo           | Modelo, batch size, quota error                         |
| Vertex AI Embeddings     | Payload inválido             |       Parcial | Aislar chunk problemático                                     | 1 intento por chunk | `EMBEDDING_FAILED` para chunk afectado                | `chunkId`, longitud, hash, error                        |
| Vertex AI Embeddings     | Modelo no disponible         |            Sí | Reintentar después o pausar job                               | 3 intentos          | Job `FAILED`/dead-letter operativo                    | Modelo, región, timestamp                               |
| Embedding cache          | Cache inconsistente          |       Parcial | Invalidar entrada y regenerar embedding                       | 1 regeneración      | `QUEUED_FOR_EMBEDDING`                                | Cache key, hash esperado, hash actual                   |
| Embedding cache          | Cache stale                  |   No es error | Invalidar controladamente                                     | No                  | `STALE` → `QUEUED_FOR_EMBEDDING`                      | Razón de invalidación                                   |
| Vertex AI Vector Search  | Error de bulk indexing       |            Sí | Reintentar lote o dividir batch                               | 3 intentos          | `INDEXED` o `INDEXING_FAILED`                         | Batch ID, vector IDs, error code                        |
| Vertex AI Vector Search  | Vector dimension mismatch    | No automático | Revisar modelo/configuración de índice                        | No                  | `INDEXING_FAILED`                                     | Dimensión esperada vs recibida, modelo                  |
| Vertex AI Vector Search  | Metadata inválida            |       Parcial | Corregir/filtrar metadata y reintentar                        | 1 intento           | `INDEXED` o `INDEXING_FAILED`                         | Metadata inválida, `chunkId`, campo                     |
| PostgreSQL / Prisma      | Timeout o conexión agotada   |            Sí | Reintentar transacción                                        | 3 intentos          | Continúa o job `FAILED`                               | Query logical name, latency, intento                    |
| PostgreSQL / Prisma      | Constraint violation         | No automático | Revisar modelo/datos duplicados                               | No                  | Dead-letter técnico                                   | Constraint, entidad, payload seguro                     |
| PostgreSQL / Prisma      | Migración/schema desalineado |            No | Detener job                                                   | No                  | Job `FAILED`                                          | Versión app, versión schema, error                      |
| Search API               | Query vacía o inválida       |            No | Responder validación 400                                      | No                  | No modifica documentos                                | Query sanitizada, usuario, request ID                   |
| Search API               | Falla de embedding de query  |            Sí | Reintentar una vez o responder error controlado               | 1-2 intentos        | Error de búsqueda, no de documento                    | Query hash, modelo, latency                             |
| Search API               | Vector Search no disponible  |            Sí | Fallback futuro o error controlado                            | 1-2 intentos        | Error runtime                                         | Correlation ID, índice, región                          |
| Search API               | Error de filtros/permisos    | No automático | Bloquear respuesta insegura                                   | No                  | Error runtime seguro                                  | Usuario/rol, filtros, regla afectada                    |

### Criterios para dead-letter

Un documento, chunk o job debe enviarse a dead-letter cuando:

1. Agota el número máximo de retries definido para su tipo de error.
2. El error es permanente y no puede resolverse por retry.
3. El payload es inválido y no puede normalizarse sin intervención.
4. Existe inconsistencia entre metadata, embedding e índice.
5. Hay error de contrato/schema que requiere corrección técnica.
6. El documento requiere una estrategia especial fuera del alcance inicial.
7. La integración externa rechaza consistentemente la operación.
8. El error podría contaminar el índice o devolver resultados inseguros.

### Información mínima de dead-letter

Cada registro de dead-letter debe incluir:

| Campo              | Descripción                                                                      |
| ------------------ | -------------------------------------------------------------------------------- |
| `deadLetterId`     | Identificador único del registro de dead-letter                                  |
| `entityType`       | `DOCUMENT`, `CHUNK`, `JOB`, `SEARCH_QUERY`, `VECTOR_INDEX_ENTRY`                 |
| `entityId`         | ID interno afectado                                                              |
| `driveFileId`      | ID de Drive si aplica                                                            |
| `chunkId`          | ID de chunk si aplica                                                            |
| `jobRunId`         | Ejecución de job relacionada                                                     |
| `correlationId`    | ID de trazabilidad transversal                                                   |
| `pipelineStage`    | Etapa donde ocurrió el fallo                                                     |
| `integration`      | Componente o servicio afectado                                                   |
| `errorCode`        | Código técnico normalizado                                                       |
| `safeErrorMessage` | Mensaje sin datos sensibles                                                      |
| `rawErrorRef`      | Referencia a log seguro, no necesariamente el error crudo                        |
| `attemptCount`     | Número de intentos realizados                                                    |
| `firstSeenAt`      | Primer timestamp del error                                                       |
| `lastSeenAt`       | Último timestamp del error                                                       |
| `nextAction`       | `MANUAL_REVIEW`, `RETRY_LATER`, `SKIP`, `FIX_CONTRACT`, `FIX_INFRA`, `REPROCESS` |
| `ownerArea`        | `backend`, `infra`, `ai`, `database`, `security`, `docs`                         |
| `severity`         | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`                                              |

### Severidad de errores

| Severidad  | Criterio                                                               | Ejemplo                                           | Acción                                                    |
| ---------- | ---------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------- |
| `LOW`      | Afecta un documento aislado y no compromete el pipeline                | MIME type no soportado                            | Registrar y continuar                                     |
| `MEDIUM`   | Afecta varios documentos o una etapa específica, pero hay recuperación | Rate limit temporal de Drive API                  | Reintentar con backoff                                    |
| `HIGH`     | Bloquea una etapa completa del pipeline                                | Vertex AI Embeddings no disponible                | Pausar job, alertar y reintentar                          |
| `CRITICAL` | Riesgo de seguridad, permisos incorrectos o resultados contaminados    | Documento eliminado sigue apareciendo en búsqueda | Bloquear publicación, retirar índice, revisar manualmente |

### Backoff sugerido

| Intento | Espera base | Comentario                                             |
| ------: | ----------: | ------------------------------------------------------ |
|       1 | 30 segundos | Retry rápido para fallos transitorios                  |
|       2 |   2 minutos | Reduce presión sobre integración externa               |
|       3 |   5 minutos | Último retry estándar                                  |
|       4 |  15 minutos | Sólo para rate limit/quota                             |
|       5 |  30 minutos | Sólo para rate limit/quota o indisponibilidad temporal |

La espera debe aplicar jitter para evitar que múltiples jobs reintenten al mismo tiempo.

### Reglas de aislamiento por batch

1. Si falla un batch de embeddings, se debe intentar dividir el lote para identificar chunks problemáticos.
2. Si falla un batch de indexación, se debe reintentar sólo el subconjunto fallido cuando sea posible.
3. Si un documento falla, no debe bloquear la ingesta de otros documentos.
4. Si falla una integración completa, el job debe pausar nuevas operaciones hacia esa integración.
5. Si hay error de contrato o schema, el job debe detenerse para evitar corrupción de datos.

### Audit events mínimos para errores

| Evento                            | Cuándo se emite                                    |
| --------------------------------- | -------------------------------------------------- |
| `pipeline.error.detected`         | Cada vez que una etapa detecta un error            |
| `pipeline.retry.scheduled`        | Cuando se agenda un retry                          |
| `pipeline.retry.started`          | Cuando inicia un retry                             |
| `pipeline.retry.succeeded`        | Cuando un retry recupera la operación              |
| `pipeline.retry.exhausted`        | Cuando se agotan los intentos                      |
| `pipeline.dead_letter.created`    | Cuando se genera registro dead-letter              |
| `pipeline.document.skipped`       | Cuando un documento se omite por regla             |
| `pipeline.document.marked_stale`  | Cuando un documento/chunk se invalida              |
| `pipeline.index_entry.removed`    | Cuando un documento eliminado se retira del índice |
| `pipeline.manual_review.required` | Cuando el sistema requiere intervención humana     |

### Resultado esperado de este bloque

Al implementar el pipeline, cada error debe producir una decisión clara:

```txt
ERROR DETECTADO
→ ¿Es recuperable?
  → Sí: retry con backoff y evidencia
  → No: ¿es omisible?
      → Sí: marcar skipped/stale/deleted según corresponda
      → No: dead-letter + revisión manual
```

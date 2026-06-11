# Indexa Mini Architecture Artifacts - PVTT-256

Paquete generado para cierre arquitectónico de PVTT-256.

## Contenido

- `architecture-design.md`: artifact principal de arquitectura.
- `c4-model.md`: modelo C4 hasta nivel 3.
- `adr.md`: architecture decision records.
- `diagrams/*.mmd`: diagramas Mermaid individuales.
- `runtime/*.mmd`: secuencias runtime de ingesta/indexación y búsqueda.

## Decisiones principales

- Semantic Indexing Pattern como patrón base.
- GCP serverless con Cloud Run y Cloud Run Jobs.
- Google Drive conserva archivos originales.
- PostgreSQL conserva metadata operacional, estados, permisos, chunks, auditoría y analytics.
- Vertex AI Vector Search conserva vectores.
- Secretos, tokens y service account keys no se guardan en DB.
- C4 documentado hasta nivel 3.

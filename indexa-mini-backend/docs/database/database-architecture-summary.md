# Indexa Mini - Database Architecture Summary

Este artifact resume la arquitectura DB aprobada para PVTT-256 como complemento del modelo C4.

## Principios

- PostgreSQL guarda metadata operacional, permisos, estados, chunks, trazabilidad, cache metadata, auditoría, analytics y referencias externas.
- Google Drive conserva archivos originales.
- Vertex AI Vector Search conserva vectores.
- PostgreSQL no guarda embedding arrays ni usa pgvector en P0.
- Secretos, OAuth tokens, refresh tokens, service account keys y credenciales no se guardan en DB.
- Las sesiones Google guardan hashes, subject, expiración y revocación, nunca tokens.
- Los jobs técnicos se auditan como SYSTEM con actor_ref lógico; la identidad real vive en IAM/Cloud Logging.

## Dominios DB

1. Seguridad, usuarios, Google identities y sesiones.
2. Drive inventory, documentos, versiones y metadata fiscal-contable.
3. Pipeline, extracción, OCR/layout, normalización y chunking.
4. Embeddings metadata, cache e index refs.
5. Búsqueda, scoring, resultados, interacciones y analytics.
6. Auditoría, errores, dead-letter, costos, configuración y evaluación.

## Invariantes

- Un documento eliminado en Drive no puede aparecer en resultados.
- Un chunk no se indexa sin embedding válido.
- Todo resultado final se rastrea a query, candidate, vector entry, chunk, document y source file.
- El semantic query cache siempre incluye user_scope_hash y filter_set_hash.
- Todo error guarda correlation_id, etapa, integración, entidad afectada y mensaje seguro.

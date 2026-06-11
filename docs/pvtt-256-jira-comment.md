## Actualización 2026-05-31 — Arquitectura formal + C4 L1-L3

Se genera el cierre arquitectónico de PVTT-256 sobre el diseño DB ya documentado. El artifact queda alineado con:

- PVTT-181 como epic de Indexa Mini.
- PVTT-255/pipeline end-to-end: discovery Drive, inventario, extracción/OCR/layout, normalización, chunking, embeddings, cache, Vertex AI Vector Search, búsqueda, scoring, auditoría y analytics.
- Requerimientos Proyecto 10: Semantic Indexing Pattern, Multi-Modal RAG readiness, embeddings/caching, indexación distribuida, document scoring, re-ranking y observabilidad.

### Artifacts generados

- Architecture Design Artifact: `architecture-design.md`
- C4 Model hasta nivel 3: `c4-model.md`
- ADRs: `adr.md`
- Mermaid diagrams:
    - `c4-level-1-system-context.mmd`
    - `c4-level-2-containers.mmd`
    - `c4-level-3a-search-api-components.mmd`
    - `c4-level-3b-pipeline-jobs-components.mmd`
- Runtime views:
    - `runtime-ingestion-indexing.mmd`
    - `runtime-search.mmd`

### Decisiones cerradas

1. Patrón principal: Semantic Indexing Pattern.
2. Patrones complementarios: Metadata-Oriented Retrieval, Multi-Modal RAG readiness, Hybrid Search y Reranking como P1/P2.
3. Orquestación: Cloud Run Search API + Cloud Run Jobs por etapa.
4. Google Drive conserva archivos originales.
5. PostgreSQL conserva metadata operacional, permisos, estados, chunks, auditoría y analytics.
6. Vertex AI Vector Search conserva vectores; PostgreSQL no usa `pgvector` en P0.
7. Secretos, OAuth tokens y service account keys no se guardan en DB.
8. Document AI se usa condicionalmente para OCR/layout/tablas.
9. Cache seguro por content hash/model/rules y query/filter/user scope hash.
10. Observabilidad, audit events, retries y dead-letter son core P0.

### C4 incluido

- Level 1: System Context.
- Level 2: Containers.
- Level 3A: Search API Cloud Run components.
- Level 3B: Pipeline Jobs Cloud Run components.

### Acceptance criteria

- [x] Arquitectura formal documentada.
- [x] C4 Level 1 generado.
- [x] C4 Level 2 generado.
- [x] C4 Level 3 generado para Search API y Pipeline Jobs.
- [x] ADRs documentados.
- [x] Seguridad, privacidad, observabilidad, retries y dead-letter incluidos.
- [x] Alineación con playbook/pipeline y requerimientos Proyecto 10.
- [x] Listo para versionar en `docs/architecture`.

Readiness: 98/100.  
Estado recomendado: listo para cerrar PVTT-256 después de adjuntar/versionar artifacts en repo o Confluence.

No transicioné el issue automáticamente a Done para respetar el checkpoint humano de cierre.

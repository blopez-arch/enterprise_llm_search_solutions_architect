# Business Context — Indexa Mini

## 1. Necesidad de negocio

Indexa Mini nace como una plataforma interna para resolver un problema operativo recurrente en un despacho contable-fiscal: la documentación crítica se encuentra dispersa en Google Drive y Shared Drives, organizada en carpetas, archivos, PDFs, documentos fiscales, evidencia administrativa y otros formatos que no siempre son fáciles de localizar mediante búsqueda tradicional.

El despacho necesita una forma confiable, trazable y semántica de encontrar información documental sin depender únicamente del nombre del archivo, la memoria del equipo o rutas manuales dentro de Drive. La búsqueda debe permitir localizar documentos por intención, contenido, metadata fiscal/contable, contexto semántico y relación con el archivo original.

Desde la perspectiva del proyecto formal, Indexa Mini se alinea con el caso de uso de **búsqueda interna corporativa**, búsqueda en bases de conocimiento, búsqueda documental técnica y recuperación sobre documentos complejos, incluyendo texto, imágenes, tablas y PDFs. El requerimiento base define el proyecto como un **motor de búsqueda empresarial basado en LLMs, indexación semántica distribuida, RAG multimodal, caching de embeddings y document scoring avanzado**.

---

## 2. Objetivo del proyecto

Construir **Indexa Mini**, un buscador semántico documental para un despacho contable-fiscal, capaz de ingerir documentos desde Google Drive, extraer y normalizar contenido, generar embeddings, indexar información en una capa semántica, permitir consultas desde una interfaz web y devolver resultados trazables al documento original.

El objetivo no es construir solamente una demo de búsqueda, sino una base empresarial Tier 1 que pueda operar de forma persistente, mantenerse activamente, auditarse, escalarse y servir como fundamento para futuras capacidades de IA documental.

En términos de negocio, Indexa Mini debe:

- Reducir el tiempo que el equipo tarda en encontrar documentos fiscales, contables y administrativos.
- Mejorar la precisión de recuperación frente a búsquedas por nombre de archivo o navegación manual.
- Preservar trazabilidad hacia la fuente documental original en Google Drive.
- Habilitar filtros y metadata relevantes para el dominio contable-fiscal.
- Construir una base técnica reusable para futuros agentes, flujos asistidos o automatizaciones documentales.
- Cumplir los 12 componentes formales del proyecto de Enterprise Search: caso de uso, modelo/infraestructura, patrón LLM, Docker, orquestación, arquitectura, ingesta, embeddings/cache, indexación, scoring/re-ranking, observabilidad y documentación.

---

## 3. Responsable / Project Lead

**Project Lead:** Benjamín López Briones.

El rol del project lead es coordinar la visión funcional, validar el valor de negocio, priorizar el alcance Tier 1, asegurar que el proyecto conserve foco en el caso contable-fiscal y tomar decisiones de alcance cuando existan trade-offs entre funcionalidad, costo, precisión, seguridad y velocidad de entrega.

---

## 4. Clasificación Tier

**Tier:** Tier 1 Virttum.

Indexa Mini debe clasificarse como **Tier 1**, no como Tier 0, porque no es un prototipo aislado ni una prueba conceptual sin operación. Es un sistema interno persistente con usuarios reales, autenticación, base de datos, integraciones externas, infraestructura cloud, mantenimiento activo y soporte operativo básico.

La clasificación Tier 1 se justifica porque el sistema requiere:

- Usuarios internos recurrentes.
- Autenticación y control de acceso.
- Base de datos para metadata, jobs, auditoría y analytics.
- Integración con Google Drive API.
- Integración con Vertex AI.
- Procesamiento documental con posibles OCR/layout capabilities.
- Despliegue en Cloud Run.
- Manejo de secretos.
- Observabilidad.
- Auditoría.
- Contratos compartidos entre frontend y backend.
- Soporte operativo básico.
- Capacidad de evolucionar hacia funcionalidades de IA más avanzadas.

La definición del playbook refuerza esta clasificación porque un Epic debe funcionar como contenedor de una necesidad de negocio/proyecto completo, con múltiples Stories, dueño de negocio, criterios de éxito, alcance y dependencias.

---

## 5. Usuarios o áreas impactadas

### Usuarios principales

Los usuarios principales son miembros internos del despacho contable-fiscal que necesitan localizar documentación de forma rápida, precisa y trazable.

Perfiles esperados:

- Personal contable.
- Personal fiscal.
- Administración interna.
- Responsables de expedientes documentales.
- Personal operativo que consulta documentos de clientes, evidencias, reportes, comprobantes o archivos históricos.
- Equipo técnico/operativo responsable de mantener la plataforma.

### Áreas impactadas

- Operación contable.
- Operación fiscal.
- Administración documental.
- Tecnología interna.
- Gestión de conocimiento.
- Auditoría y control documental.
- Soporte operativo.

### Necesidades de usuario

Los usuarios necesitan:

- Buscar documentos por contenido, no solo por nombre.
- Recuperar documentos aunque no recuerden la ruta exacta.
- Filtrar por metadata relevante.
- Ver snippets que expliquen por qué un resultado es relevante.
- Abrir el archivo original en Google Drive.
- Confiar en que los resultados respetan permisos y trazabilidad.
- Tener una experiencia suficientemente simple para uso interno cotidiano.

---

## 6. Problema actual

El problema central es la fricción en la localización de documentos. En un entorno contable-fiscal, los archivos suelen crecer en volumen, variedad y complejidad. Google Drive resuelve almacenamiento y colaboración, pero no necesariamente resuelve recuperación semántica, scoring avanzado, re-ranking, metadata de dominio o trazabilidad analítica.

Dolores actuales esperados:

- Documentos distribuidos en carpetas y Shared Drives.
- Nombres de archivo no siempre descriptivos.
- PDFs o documentos escaneados que requieren extracción/OCR.
- Búsqueda tradicional insuficiente para preguntas semánticas.
- Dependencia de conocimiento humano sobre “dónde está cada cosa”.
- Falta de scoring o explicación clara de relevancia.
- Dificultad para medir calidad de búsqueda.
- Falta de analytics sobre qué buscan los usuarios y qué no encuentran.
- Riesgo de duplicidad documental o pérdida de contexto.
- Baja trazabilidad operativa sobre consultas, resultados y documentos indexados.

---

## 7. Propuesta de valor

Indexa Mini convierte el repositorio documental del despacho en una capa consultable semánticamente. En vez de depender únicamente de estructura de carpetas o búsqueda textual simple, el sistema crea un índice enriquecido con embeddings, metadata, chunks, scoring y referencias al documento original.

La propuesta de valor se resume en:

**“Encontrar documentación fiscal-contable dispersa en Drive con precisión semántica, trazabilidad y contexto operativo, reduciendo tiempo de búsqueda y creando una base empresarial para futuras capacidades de IA.”**

Beneficios esperados:

- Menor tiempo de búsqueda documental.
- Mayor precisión en recuperación de documentos.
- Mejora en trazabilidad hacia la fuente original.
- Mayor reutilización de conocimiento interno.
- Base tecnológica para RAG, agentes o workflows futuros.
- Mejor control sobre metadata, auditoría y analytics.
- Reducción de dependencia de conocimiento informal del equipo.
- Profesionalización del manejo documental interno.

---

## 8. Alcance general

El alcance inicial de Indexa Mini incluye una plataforma funcional de búsqueda semántica empresarial sobre un Shared Drive inicial llamado `indexa`.

### Alcance funcional

Indexa Mini debe permitir:

1. Inventariar documentos desde Google Drive / Shared Drive.
2. Extraer contenido textual y metadata.
3. Aplicar OCR/layout cuando el tipo de archivo lo requiera.
4. Normalizar contenido documental.
5. Dividir documentos en chunks útiles para búsqueda.
6. Generar embeddings con Vertex AI.
7. Indexar vectores en Vertex AI Vector Search.
8. Guardar metadata, jobs, permisos, auditoría y analytics en PostgreSQL.
9. Ejecutar búsquedas semánticas desde una API.
10. Devolver resultados con snippet, ruta, metadata, score y link original.
11. Consumir contratos compartidos desde `@indexa/contracts`.
12. Registrar logs estructurados y audit events con correlation ID.
13. Desplegar frontend, backend y jobs de forma independiente.
14. Operar en GCP, región `us-central1`.

### Alcance técnico de alto nivel

El Epic define una arquitectura base con:

- Backend NestJS en `indexa-mini-backend`.
- Frontend React/Vite en `indexa-mini-frontend`.
- PostgreSQL + Prisma.
- Vertex AI para embeddings, semantic retrieval, query rewriting y re-ranking.
- Vertex AI Vector Search como índice semántico.
- Google Drive API para ingesta.
- Document AI para OCR/layout cuando aplique.
- Artifact Registry para imágenes Docker y paquete `@indexa/contracts`.
- Cloud Run Service para API.
- Cloud Run Jobs para ingesta e indexación.
- Cloud Run static container para frontend.
- Secret Manager para credenciales.
- Cloud Logging/Monitoring para observabilidad.

### Alcance académico/profesional requerido

El proyecto debe cubrir los componentes formales de Enterprise Search definidos en el requerimiento: definición avanzada de caso de uso, selección de modelo e infraestructura, patrón Semantic Indexing, contenerización, orquestación, arquitectura completa, pipeline de ingesta, embeddings/cache, indexación semántica distribuida, scoring/re-ranking, observabilidad y documentación profesional.

---

## 9. Fuera de alcance inicial

Para conservar el foco Tier 1 y evitar expansión prematura, quedan fuera del alcance inicial:

- Agentes autónomos.
- Workflows fiscales automatizados.
- Chat RAG completo como interfaz principal.
- OAuth individual por usuario para Drive.
- Multi-tenant formal.
- Row Level Security formal.
- Arquitectura Tier 2.
- Uso de `pgvector`.
- Automatización fiscal end-to-end.
- Sustitución de sistemas contables.
- Gestión documental completa tipo DMS.
- Edición o modificación de documentos en Drive desde Indexa.
- Clasificación legal/fiscal definitiva sin revisión humana.
- Integraciones con sistemas externos distintos a los explícitamente definidos.
- Analítica avanzada predictiva fuera de search analytics inicial.
- Operación multiempresa o multi-despacho.

Este fuera de alcance es importante porque el objetivo es entregar una base empresarial sólida de búsqueda semántica, no resolver en la primera fase todos los posibles flujos documentales o fiscales.

---

## 10. Capacidades principales esperadas

### 10.1 Ingesta documental

El sistema debe conectarse al Shared Drive inicial `indexa`, inventariar archivos, extraer metadata y preparar los documentos para procesamiento.

Debe contemplar:

- Identificación de archivos.
- Rutas y jerarquías.
- IDs originales de Drive.
- Tipos MIME.
- Fechas relevantes.
- Estado de procesamiento.
- Control de errores.
- Reintentos.
- Dead-letter o manejo de fallos.
- Trazabilidad del job de ingesta.

### 10.2 Extracción y normalización

Indexa Mini debe transformar documentos heterogéneos en contenido procesable para búsqueda.

Debe incluir:

- Extracción de texto.
- Limpieza de ruido.
- Normalización UTF-8.
- OCR si aplica.
- Extracción de layout si aplica.
- Estructuración básica de tablas cuando sea viable.
- Asociación entre contenido extraído y documento original.

El requerimiento formal exige limpieza, normalización, OCR cuando aplique, multi-modal ingestion, tablas estructuradas y chunking semántico/multimodal.

### 10.3 Chunking

Los documentos deben dividirse en unidades semánticas que mantengan contexto suficiente para búsqueda y recuperación.

El chunking debe considerar:

- Tamaño útil para embeddings.
- Preservación de contexto.
- Asociación con documento, página/sección y metadata.
- Posible relación con imagen o tabla de origen.
- Evitar pérdida de significado por cortes arbitrarios.

### 10.4 Embeddings

Cada chunk relevante debe transformarse en vector mediante Vertex AI embeddings, permitiendo recuperación semántica.

Debe considerarse:

- Batch processing.
- Cache de embeddings por documento/chunk.
- Invalidación cuando cambie el archivo fuente.
- Control de costos.
- Reprocesamiento selectivo.
- Trazabilidad de modelo/versión de embedding.

El requerimiento formal pide generación masiva de embeddings, estrategias batch, cache por documento, semantic query cache, invalidación y evaluación de costos.

### 10.5 Indexación semántica

El sistema debe usar Vertex AI Vector Search como índice semántico principal, no `pgvector`.

Debe soportar:

- Bulk indexing.
- Metadata indexing.
- Reindexación cuando cambien documentos.
- Versionado o tracking de índice.
- Asociación vector → chunk → documento → Drive original.
- Preparación para escalabilidad futura.

### 10.6 Búsqueda

El usuario debe poder realizar búsquedas desde frontend/API y obtener resultados ordenados por relevancia.

Los resultados deben incluir:

- Snippet.
- Ruta documental.
- Metadata.
- Score.
- Link original de Drive.
- Información suficiente para entender por qué el resultado apareció.

### 10.7 Scoring y re-ranking

El sistema debe incorporar una estrategia de relevancia que pueda evolucionar desde scoring semántico inicial hacia re-ranking más avanzado.

Debe considerar:

- Semantic score.
- Metadata boosting.
- Posible baseline lexical.
- Posible hybrid score.
- Re-ranking con Vertex AI o LLM.
- Métricas de calidad como Precision@K, Recall@K y MRR.

El requerimiento formal exige scoring con baseline TF-IDF/BM25, semantic score, hybrid score, re-ranking y experimentos comparativos.

### 10.8 Observabilidad y analytics

Como plataforma Tier 1, Indexa Mini debe registrar telemetría operativa y eventos de auditoría.

Debe incluir:

- Logs estructurados.
- Correlation ID.
- Métricas de latencia.
- Métricas por etapa del pipeline.
- Estado de jobs.
- Errores de ingesta/indexación.
- Search analytics.
- Audit events.
- Posible heatmap de queries.
- Evidencia operativa para soporte.

El requerimiento formal pide métricas de uso de índices, latencia por etapa, evaluación por dominio, logs de búsqueda, heatmaps y RAGAS si aplica.

---

## 11. Reglas de negocio y relevancia

Indexa Mini debe priorizar resultados útiles para un contexto contable-fiscal. La relevancia no debe depender únicamente de similitud semántica genérica, sino también de señales documentales y metadata.

Reglas esperadas:

- El resultado debe estar vinculado a un documento original accesible en Drive.
- El snippet debe provenir del contenido indexado.
- El score debe representar relevancia calculada, no un orden arbitrario.
- La metadata debe ayudar a distinguir documentos similares.
- Los documentos más relevantes semánticamente deben aparecer primero.
- La ruta o ubicación del archivo debe presentarse para contexto.
- El sistema debe evitar exponer resultados sin trazabilidad.
- Los resultados deben poder auditarse mediante logs.
- La indexación debe poder repetirse o invalidarse cuando cambie el documento fuente.
- Los errores de procesamiento no deben bloquear todo el pipeline.

Criterios de relevancia candidatos:

- Similitud semántica query/chunk.
- Coincidencia con metadata fiscal/contable.
- Recencia o vigencia del documento, cuando aplique.
- Tipo documental.
- Ruta/carpeta.
- Calidad del texto extraído.
- Score de re-ranking.
- Penalización de documentos incompletos o fallidos.
- Boost por documentos explícitamente relacionados con el dominio consultado.

---

## 12. Sistemas, repositorios y dependencias

### Repositorios

- `indexa-mini-backend`
- `indexa-mini-frontend`

### Paquete compartido

- `@indexa/contracts`

### Cloud environments

- Dev: `virttum-dev` / project ID `potent-comfort-487200-u2`
- Prod: `virttum-prod` / project ID `virttum-prod`

### Región

- `us-central1`

Justificación de región:

- Compatibilidad con Cloud Run.
- Compatibilidad con Vertex AI.
- Compatibilidad con Vertex AI Vector Search.
- Reducción de complejidad operativa.
- Colocalización de API, jobs, buckets, despliegues y servicios de IA.
- Menor latencia regional al centralizar componentes.

### Drive inicial

- Nombre: `indexa`
- ID: `0AJz8qxz4CqI6Uk9PVA`

### Dependencias externas

- Google Drive API.
- Vertex AI.
- Vertex AI Vector Search.
- Document AI.
- Secret Manager.
- Cloud Logging.
- Cloud Monitoring.
- Artifact Registry.
- PostgreSQL administrado o desplegado según arquitectura final.
- Terraform para ambientes cloud base.

---

## 13. Arquitectura de negocio

Desde negocio, Indexa Mini debe operar como una cadena de valor documental:

```text
Documentos en Drive
   ↓
Inventario e ingesta
   ↓
Extracción / OCR / normalización
   ↓
Chunking semántico
   ↓
Embeddings
   ↓
Indexación vectorial
   ↓
Búsqueda semántica
   ↓
Scoring / re-ranking
   ↓
Resultado trazable al documento original
   ↓
Analytics, auditoría y mejora continua
```

El usuario no necesita conocer la complejidad técnica del pipeline. La experiencia de negocio debe ser simple: buscar, revisar resultados, abrir documento fuente y confiar en que el sistema mantiene trazabilidad.

---

## 14. Criterios de éxito

El Epic se considera exitoso cuando se cumplan los siguientes criterios:

- [ ] El ambiente cloud base existe en Terraform para dev/prod.
- [ ] El backend puede desplegarse de forma independiente.
- [ ] El frontend puede desplegarse de forma independiente.
- [ ] API, workers y frontend operan en `us-central1`.
- [ ] El Shared Drive `indexa` puede ser inventariado con service account.
- [ ] Los documentos pueden extraerse, normalizarse, chunkease e indexarse.
- [ ] La búsqueda semántica usa Vertex AI Vector Search.
- [ ] No se usa `pgvector` como índice semántico principal.
- [ ] PostgreSQL conserva metadata, jobs, auditoría y analytics.
- [ ] Los resultados incluyen snippet, ruta, metadata, score y link original de Drive.
- [ ] El sistema registra audit events.
- [ ] El sistema registra logs estructurados con correlation ID.
- [ ] El frontend consume contratos desde `@indexa/contracts`.
- [ ] Existe documentación de usuario.
- [ ] Existe documentación de administrador.
- [ ] Se cubren los 12 componentes del requerimiento formal de Enterprise Search.
- [ ] Existen métricas mínimas de evaluación de búsqueda.
- [ ] Existe evidencia de despliegue y operación básica.
- [ ] Existe una base extensible para futuras capacidades de IA documental.

---

## 15. KPIs de negocio y producto

### KPIs de búsqueda

- **Recall@K:** mide si los documentos relevantes aparecen dentro de los primeros K resultados.
- **Precision@K:** mide qué proporción de los primeros K resultados son útiles.
- **MRR:** mide qué tan rápido aparece el primer resultado útil.
- **Document Scoring Accuracy:** mide la calidad del score de relevancia.
- **Latencia de búsqueda:** tiempo desde consulta hasta respuesta.
- **Costo por 1k búsquedas:** costo operativo estimado de consultas.

Estos KPIs están explícitamente alineados con el requerimiento formal del proyecto.

### KPIs operativos

- Tiempo promedio de ingesta por documento.
- Porcentaje de documentos procesados exitosamente.
- Tasa de fallos de extracción.
- Tasa de reintentos.
- Latencia por etapa del pipeline.
- Tiempo promedio de indexación.
- Número de documentos indexados.
- Número de chunks generados.
- Número de queries por periodo.
- Queries sin resultados.
- Queries con baja confianza.
- Errores por integración externa.
- Costo mensual por embeddings/indexación/búsqueda.

### KPIs de adopción

- Usuarios internos activos.
- Búsquedas por usuario.
- Documentos abiertos desde resultados.
- Tasa de refinamiento de consulta.
- Búsquedas exitosas reportadas.
- Feedback de utilidad por resultado, si se implementa.

---

## 16. Stories esperadas

De acuerdo con el playbook, las Stories deben representar capacidades visibles o funcionales que contribuyen al Epic, mientras que las Tasks deben contener el trabajo técnico por área. La descomposición debe seguir la cadena Epic → Story → Task → Subtask.

### Story 1 — Inicializar backend monorepo Indexa Mini

Como equipo técnico, quiero contar con una base backend NestJS organizada, versionada y lista para integrar módulos de ingesta, búsqueda, jobs, contratos y observabilidad, para acelerar el desarrollo seguro del sistema.

### Story 2 — Inicializar frontend Indexa Mini

Como usuario interno, quiero contar con una interfaz web inicial para buscar documentos, revisar resultados y abrir archivos de Drive, para usar Indexa Mini sin depender de herramientas técnicas.

### Story 3 — Crear contrato compartido `@indexa/contracts`

Como equipo de desarrollo, quiero contratos compartidos entre frontend y backend, para garantizar consistencia en modelos, errores, búsqueda, jobs, documentos, auditoría y analytics.

### Story 4 — Implementar inventario de Google Drive

Como sistema, quiero inventariar archivos del Shared Drive `indexa`, para conocer qué documentos existen, sus rutas, metadata y estado inicial de procesamiento.

### Story 5 — Implementar pipeline de ingesta y extracción documental

Como sistema, quiero extraer y normalizar contenido desde documentos de Drive, para convertir archivos heterogéneos en contenido procesable.

### Story 6 — Implementar chunking semántico

Como sistema, quiero dividir documentos en chunks útiles, para generar embeddings que preserven contexto y mejoren recuperación.

### Story 7 — Implementar generación y cache de embeddings

Como sistema, quiero generar embeddings con Vertex AI y cachearlos, para reducir costos y evitar reprocesamiento innecesario.

### Story 8 — Implementar indexación en Vertex AI Vector Search

Como sistema, quiero indexar chunks en Vertex AI Vector Search, para habilitar recuperación semántica escalable.

### Story 9 — Implementar API de búsqueda

Como usuario interno, quiero ejecutar consultas semánticas y recibir resultados relevantes con snippet, metadata, score y link a Drive.

### Story 10 — Implementar scoring y re-ranking

Como usuario interno, quiero que los resultados aparezcan ordenados por relevancia real, para reducir tiempo de búsqueda y aumentar confianza.

### Story 11 — Implementar auditoría y search analytics

Como responsable operativo, quiero registrar eventos, métricas y logs de búsqueda, para monitorear uso, errores, calidad y oportunidades de mejora.

### Story 12 — Implementar despliegue cloud y operación Tier 1

Como equipo técnico, quiero desplegar backend, frontend y jobs en GCP con secretos, logs y monitoreo, para operar Indexa Mini como sistema interno persistente.

### Story 13 — Documentación de usuario y administrador

Como usuario y administrador del sistema, quiero documentación clara de uso, operación y mantenimiento, para adoptar y soportar Indexa Mini correctamente.

---

## 17. Riesgos y dependencias

### Riesgos de negocio

- Baja adopción si la experiencia de búsqueda no es simple.
- Expectativa de que el sistema funcione como chat RAG completo desde la primera fase.
- Expectativa de automatización fiscal cuando el alcance inicial es búsqueda documental.
- Falta de criterios humanos para validar relevancia.
- Documentos con mala calidad de origen que afecten resultados.

### Riesgos técnicos

- Complejidad en extracción de PDFs escaneados.
- Costos por embeddings si no hay cache o batch eficiente.
- Latencia elevada si el pipeline de búsqueda no se optimiza.
- Fallos de permisos o service account en Drive.
- Desalineación entre metadata documental y necesidades reales del despacho.
- Reindexación costosa ante cambios masivos.
- Dificultad para evaluar relevancia sin dataset de prueba.
- Dependencia de servicios GCP y Vertex AI.

### Riesgos de seguridad

- Exposición accidental de documentos si no se respeta trazabilidad/permisos.
- Manejo incorrecto de secretos.
- Logs con contenido sensible.
- Falta de separación adecuada entre dev/prod.
- Auditoría insuficiente sobre consultas y accesos.

### Dependencias críticas

- Acceso al Shared Drive `indexa`.
- Service account con permisos correctos.
- GCP dev/prod disponible.
- Vertex AI habilitado.
- Vertex AI Vector Search configurado.
- PostgreSQL disponible.
- Contratos `@indexa/contracts` definidos.
- Terraform base.
- Definición de metadata mínima fiscal/contable.
- Validación funcional del despacho sobre calidad de resultados.

---

## 18. Supuestos

- El primer dominio documental será el Shared Drive `indexa`.
- El sistema se construirá inicialmente para usuarios internos.
- La autenticación será necesaria desde Tier 1.
- No habrá multi-tenant formal en la primera fase.
- No habrá OAuth individual por usuario para Drive en el alcance inicial.
- La trazabilidad al documento original es obligatoria.
- Vertex AI Vector Search será el índice semántico principal.
- PostgreSQL conservará metadata operativa, no será el vector store principal.
- El frontend y backend se desplegarán por separado.
- Los contratos compartidos serán fuente de consistencia entre capas.
- La calidad de búsqueda se evaluará con métricas de recuperación y feedback operativo.

---

## 19. Restricciones y decisiones de diseño

### Restricciones

- Región principal: `us-central1`.
- Índice semántico: Vertex AI Vector Search.
- No usar `pgvector` como solución principal.
- No incluir arquitectura Tier 2.
- No incluir multi-tenant formal.
- No incluir agentes autónomos.
- No incluir chat RAG completo como interfaz principal inicial.
- Mantener trazabilidad a Google Drive.
- Registrar logs y auditoría desde el diseño inicial.

### Decisiones clave

- Usar GCP como nube base.
- Usar Cloud Run para servicios y jobs.
- Usar Vertex AI para embeddings y capacidades semánticas.
- Usar PostgreSQL + Prisma para metadata, jobs, auditoría y analytics.
- Usar contratos compartidos `@indexa/contracts`.
- Separar frontend y backend en repos independientes.
- Tratar el sistema como Tier 1 desde el inicio, con operación y mantenimiento.

---

## 20. Readiness

El Epic tiene una base fuerte de definición y puede considerarse listo para ejecución/refinamiento avanzado.

De acuerdo con el playbook, un Epic debe tener necesidad de negocio clara, owner, criterios de éxito, scope/out of scope, Stories esperadas y sistemas/dependencias. La escala de readiness marca `85+` como listo para creación en Jira, mientras que valores inferiores requieren refinamiento o discovery.

### Score recomendado

**Readiness: 94/100**

### Justificación

- Necesidad de negocio clara: **20/20**
- Project lead identificado: **15/15**
- Criterios de éxito definidos: **20/20**
- Scope y out of scope definidos: **15/15**
- Stories esperadas identificadas: **14/15**
- Sistemas/repos/dependencias definidos: **10/15**

La principal oportunidad de mejora no está en el business context, sino en cerrar definiciones operativas más específicas, por ejemplo:

- Dataset inicial de evaluación.
- Valores exactos de metadata fiscal/contable.
- Objetivos numéricos de latencia.
- Objetivos numéricos de Precision@K / Recall@K.
- Reglas finales de permisos.
- Volumen documental esperado.
- Política de retención de logs.
- Estrategia exacta de reindexación incremental.

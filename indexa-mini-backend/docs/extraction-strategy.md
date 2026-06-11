# PVTT-218 — Extraction Strategy para Indexa Mini

## 1. Objetivo

Definir la estrategia de extracción documental por tipo de archivo para Indexa Mini, separando qué formatos se procesan con extractores locales o export de Google Drive y cuáles deben procesarse con Document AI.

La estrategia debe dejar implementable PVTT-216, evitando ambigüedad sobre cuándo usar extracción local, cuándo usar Drive export, cuándo usar Document AI y qué hacer cuando un documento no pueda leerse.

---

## 2. Principio de decisión

La regla principal de Indexa Mini será:

1. Usar extractor local o export de Google Drive para archivos de texto simple, documentos estructurados de bajo riesgo y formatos que ya contienen texto accesible.
2. Usar Document AI para documentos no simples, documentos escaneados, imágenes, PDFs complejos, documentos con layout visual relevante y formatos donde se requiera OCR o lectura robusta de layout.
3. Si Document AI falla, no se intentará una cadena infinita de fallbacks. El documento se marcará como `not_readable` o `extraction_failed`, se registrará el error y se conservará únicamente metadata operativa, ruta, nombre de archivo y datos de Drive para búsqueda secundaria o diagnóstico.
4. Ningún archivo fallido debe pasar a chunking, embeddings o indexación semántica como si tuviera contenido confiable.

---

## 3. Por qué Document AI es buena opción para Indexa Mini

Document AI es adecuado para Indexa Mini porque resuelve los problemas que los extractores locales no cubren bien:

- Permite extraer texto de PDFs escaneados e imágenes mediante OCR.
- Puede procesar documentos con layout complejo donde el orden visual importa.
- Devuelve una estructura de salida más rica que texto plano, incluyendo páginas y elementos detectados.
- Está integrado nativamente al ecosistema GCP que ya usa Indexa Mini.
- Permite separar extracción visual/OCR de los pasos posteriores de chunking, embeddings e indexación.
- Tiene procesadores gestionados, por lo que evita construir y mantener OCR propio.
- Soporta batch processing para cargas masivas de documentos.
- Puede operar con Cloud Storage como entrada/salida para documentos grandes o procesos asíncronos.
- Aporta trazabilidad operativa mediante processor ID, processor version, operaciones batch y errores controlables.

La recomendación para Tier 1 es usar Document AI de forma dirigida, no indiscriminada. Para archivos simples, el extractor local o Drive export será más barato, más rápido y más controlable. Para documentos escaneados o complejos, Document AI será el camino principal.

---

## 4. Matriz formato → estrategia de extracción

| Tipo de archivo      | MIME / extensión esperada                                 | Estrategia primaria                                                      | Estrategia secundaria                                                                | Resultado esperado                                    | Observaciones                                                                                                                                     |
| -------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google Docs          | `application/vnd.google-apps.document`                    | Drive export a texto, HTML o DOCX controlado                             | Document AI Layout Parser solo si el export pierde estructura crítica                | Texto normalizado + secciones simples                 | Se considera documento de texto simple. No mandar a Document AI por default.                                                                      |
| Google Sheets        | `application/vnd.google-apps.spreadsheet`                 | Drive export a CSV/XLSX o lectura tabular controlada                     | Document AI solo si se exporta como PDF/imagen y se requiere layout visual           | Tablas normalizadas + hojas + filas                   | Preservar hojas, nombres de columnas y celdas útiles.                                                                                             |
| TXT / MD / CSV       | `.txt`, `.md`, `.csv`                                     | Extractor local                                                          | Marcar no legible si está corrupto o encoding inválido                               | Texto plano normalizado UTF-8                         | Caso más simple. No requiere Document AI.                                                                                                         |
| JSON                 | `.json`                                                   | Extractor local + stringify controlado o extracción de campos relevantes | Marcar no legible si JSON inválido                                                   | Texto normalizado + metadata estructurada si aplica   | Útil para logs o exports técnicos.                                                                                                                |
| XML fiscal           | `.xml`                                                    | Parser local XML                                                         | Marcar no legible si XML inválido                                                    | Texto derivado + campos fiscales candidatos           | Debe tratarse como texto estructurado, no como OCR. Importante para CFDI u otros documentos fiscales.                                             |
| DOCX                 | `.docx`                                                   | Parser local DOCX                                                        | Document AI Layout Parser si el layout visual es relevante o el parser falla         | Texto + secciones                                     | Aunque Document AI soporta OOXML vía Layout Parser, para Indexa Mini DOCX debe ser local primero.                                                 |
| XLSX                 | `.xlsx`                                                   | Parser local XLSX                                                        | Document AI Layout Parser solo si se requiere lectura visual del archivo renderizado | Tablas + hojas + filas                                | Cada hoja debe conservarse como unidad lógica.                                                                                                    |
| PDF nativo simple    | `.pdf` con texto seleccionable                            | Document AI OCR/Layout según regla general de no-texto-simple            | Si Document AI falla: no legible + metadata/nombre                                   | Texto por página + posibles bloques                   | Aunque pueda extraerse localmente, por la regla definida para PVTT-218 los PDFs quedan en ruta Document AI salvo decisión futura de optimización. |
| PDF escaneado        | `.pdf` imagen                                             | Document AI Enterprise OCR                                               | Si falla: no legible + metadata/nombre                                               | Texto OCR por página + quality signals si disponibles | Caso principal de Document AI.                                                                                                                    |
| Imagen               | `.jpg`, `.jpeg`, `.png`, `.tiff`, `.gif`, `.bmp`, `.webp` | Document AI Enterprise OCR                                               | Si falla: no legible + metadata/nombre                                               | Texto OCR + página única o páginas si aplica          | Requiere OCR. Validar resolución y tamaño.                                                                                                        |
| HTML                 | `.html`                                                   | Document AI Layout Parser si no es texto simple controlado               | Extractor local solo si es HTML simple y confiable                                   | Texto + estructura aproximada                         | HTML en Document AI está ligado a Layout Parser.                                                                                                  |
| PPTX                 | `.pptx`                                                   | Document AI Layout Parser                                                | Si falla: no legible + metadata/nombre                                               | Texto por slide + layout si disponible                | No es prioridad inicial salvo que aparezca en Drive.                                                                                              |
| PDF/archivo corrupto | Cualquier tipo                                            | Intento según matriz                                                     | Si falla: `not_readable`                                                             | Solo metadata + error                                 | No debe llegar a chunking.                                                                                                                        |
| Formato no soportado | Cualquier otro                                            | No procesar contenido                                                    | `unsupported`                                                                        | Solo metadata + nombre                                | Registrar para revisión operativa.                                                                                                                |

---

## 5. Procesadores Document AI recomendados

### Habilitar

#### Enterprise Document OCR

Uso recomendado:

- PDFs escaneados.
- Imágenes.
- Documentos visuales donde el contenido no está disponible como texto simple.
- PDFs donde se necesita OCR confiable.
- Documentos de baja estructura donde basta recuperar texto y páginas.

Motivo:

- Es el procesador principal para digitalizar texto.
- Tiene costo menor que Form Parser y Layout Parser.
- Es suficiente para convertir documentos escaneados en texto buscable.

#### Layout Parser

Uso recomendado:

- Documentos donde el layout visual importa para preservar orden de lectura.
- PDFs complejos con tablas, columnas, bloques o secciones visuales.
- HTML, DOCX, XLSX o PPTX cuando se decida procesarlos con Document AI.
- Casos donde se quiera aprovechar chunking inicial del parser.

Motivo:

- Es más caro que OCR, pero más útil cuando la estructura importa.
- Debe usarse selectivamente, no como default universal.

### Evitar por ahora

#### Form Parser

No se recomienda como default para PVTT-218/PVTT-216.

Motivo:

- Está orientado a extracción de estructuras y campos de formularios.
- Es más caro que OCR y Layout Parser.
- Indexa Mini no necesita inicialmente extracción determinística de formularios, sino búsqueda semántica documental.

#### Custom Extractor / Custom Classifier / Custom Splitter

No se recomiendan en la primera fase.

Motivo:

- Requieren dataset, entrenamiento, evaluación y operación adicional.
- Son más adecuados para una fase posterior cuando ya exista evidencia de tipos documentales repetitivos y volumen suficiente.

---

## 6. Regla de decisión operativa

La implementación debe resolver el extractor mediante una función tipo `resolveExtractionStrategy(file)`.

### Decisión base

```text
Si el archivo es texto simple o estructura simple:
    usar extractor local o Drive export.

Si el archivo no es texto simple:
    usar Document AI.

Si Document AI falla:
    marcar archivo como no legible.
    conservar metadata, nombre, ruta y datos Drive.
    registrar error.
    no enviar a chunking.
```

### Texto simple / estructura simple

Se consideran simples:

- Google Docs exportables.
- Google Sheets exportables.
- TXT.
- MD.
- CSV.
- JSON.
- XML.
- DOCX cuando el contenido se puede extraer con parser local.
- XLSX cuando el contenido se puede extraer con parser local.

### No texto simple

Se consideran no simples:

- PDF.
- PDF escaneado.
- Imágenes.
- PPTX.
- HTML complejo.
- Documentos con layout visual relevante.
- Archivos donde el parser local no produce texto confiable.
- Archivos donde se requiere OCR.

---

## 7. Fallback

El fallback oficial para esta fase será conservador:

1. Intentar el método definido por la matriz.
2. Si falla extractor local en archivo simple, registrar error y marcar `extraction_failed` o `not_readable`.
3. Si falla Document AI, registrar error y marcar `document_ai_failed`.
4. Conservar:
    - `driveFileId`
    - `fileName`
    - `sourcePath`
    - `mimeType`
    - `modifiedTime`
    - `size`
    - `webViewLink`
    - `parents`
    - `sharedDriveId`
    - error code
    - error message sanitizado
    - extraction attempt count

5. No generar chunks.
6. No generar embeddings.
7. No indexar contenido semántico.
8. Permitir que el documento aparezca solo como inventario o búsqueda por metadata/nombre si la capa de búsqueda lo soporta.

No se hará fallback a OCR alternativo local en esta fase. El objetivo es mantener el pipeline simple, auditable y Tier 1, no construir una cadena de extracción difícil de operar.

---

## 8. Metadata mínima a preservar

Todo output de extracción debe preservar como mínimo:

```ts
type ExtractedDocument = {
	driveFileId: string;
	fileName: string;
	mimeType: string;
	sourcePath: string;
	webViewLink?: string;
	modifiedTime?: string;
	size?: string;

	extractionStatus:
		| 'pending'
		| 'extracting'
		| 'extracted'
		| 'not_readable'
		| 'unsupported'
		| 'failed';

	extractionMethod:
		| 'drive_export'
		| 'local_parser'
		| 'document_ai_ocr'
		| 'document_ai_layout'
		| 'metadata_only';

	text?: string;

	pages?: Array<{
		pageNumber: number;
		text?: string;
	}>;

	sections?: Array<{
		title?: string;
		text: string;
		pageStart?: number;
		pageEnd?: number;
	}>;

	tables?: Array<{
		tableIndex: number;
		pageNumber?: number;
		sheetName?: string;
		rows: string[][];
	}>;

	metadata: {
		driveFileId: string;
		fileName: string;
		sourcePath: string;
		mimeType: string;
		modifiedTime?: string;
		size?: string;
		sharedDriveId?: string;
		parentFolderIds?: string[];
		parentFolderNames?: string[];

		pageCount?: number;
		sectionCount?: number;
		tableCount?: number;

		rfc?: string;
		razonSocial?: string;
		cliente?: string;
		year?: string;
		periodo?: string;
		tipoDocumental?: string;
	};

	warnings: string[];

	error?: {
		code: string;
		message: string;
		retryable: boolean;
		provider?: 'local' | 'drive' | 'document_ai';
	};
};
```

---

## 9. Output esperado por estado

### `extracted`

Debe tener texto normalizado suficiente para chunking.

```text
status = extracted
readyForChunking = true
text.length > 0
```

### `not_readable`

Debe conservar metadata, pero no contenido confiable.

```text
status = not_readable
readyForChunking = false
readyForEmbedding = false
searchableByContent = false
searchableByMetadata = true
```

### `unsupported`

Debe indicar que el formato no forma parte del scope.

```text
status = unsupported
readyForChunking = false
readyForEmbedding = false
searchableByMetadata = true
```

### `failed`

Debe indicar error técnico posiblemente retryable.

```text
status = failed
readyForChunking = false
readyForEmbedding = false
retryable = true | false
```

---

## 10. Prerequisitos de configuración

### GCP

- Proyecto GCP dev habilitado: `potent-comfort-487200-u2`.
- Proyecto GCP prod habilitado: `virttum-prod`.
- Región operativa principal del sistema: `us-central1`.
- Location de Document AI: usar `us` como multirregión recomendada para los procesadores, salvo que se decida explícitamente una región single-region soportada.
- Billing habilitado en los proyectos donde se usará Document AI.
- Document AI API habilitada.
- Google Drive API habilitada.
- Cloud Storage API habilitada.
- Cloud Logging habilitado.
- Cloud Monitoring habilitado.
- Secret Manager habilitado.

### Document AI

Crear al menos estos procesadores:

- `indexa-mini-ocr-dev`
    - Tipo: Enterprise Document OCR.
    - Location: `us`.
    - Proyecto: dev.

- `indexa-mini-layout-dev`
    - Tipo: Layout Parser.
    - Location: `us`.
    - Proyecto: dev.

Para prod, crear equivalentes:

- `indexa-mini-ocr-prod`
- `indexa-mini-layout-prod`

Guardar en configuración segura:

- `DOCUMENT_AI_LOCATION`
- `DOCUMENT_AI_OCR_PROCESSOR_ID`
- `DOCUMENT_AI_LAYOUT_PROCESSOR_ID`
- `DOCUMENT_AI_PROJECT_ID`
- `DOCUMENT_AI_PROCESSOR_VERSION`, si se fija versión explícita.

### Cloud Storage

Crear buckets separados para staging y output de Document AI:

- `indexa-mini-docai-input-dev`
- `indexa-mini-docai-output-dev`
- `indexa-mini-docai-input-prod`
- `indexa-mini-docai-output-prod`

Los buckets deben tener:

- Uniform bucket-level access.
- Retention policy definida.
- Lifecycle rule para borrar temporales.
- Separación dev/prod.
- Permisos mínimos para la service account de procesamiento.

### IAM / Service Accounts

Service account recomendada:

- `indexa-mini-ingestion-sa`

Permisos mínimos requeridos:

- Lectura sobre Shared Drive `indexa` mediante Google Drive API.
- Permiso para invocar Document AI processors.
- Lectura/escritura en buckets temporales de Cloud Storage usados por Document AI.
- Permiso para leer secretos necesarios desde Secret Manager.
- Permiso para escribir logs estructurados.

No guardar llaves de service account en la base de datos. Las credenciales deben resolverse por Workload Identity / runtime identity en Cloud Run o por Secret Manager solo cuando aplique.

### Variables de entorno

Variables mínimas para backend/jobs:

```env
GOOGLE_CLOUD_PROJECT=potent-comfort-487200-u2
GOOGLE_CLOUD_LOCATION=us-central1

DOCUMENT_AI_PROJECT_ID=potent-comfort-487200-u2
DOCUMENT_AI_LOCATION=us
DOCUMENT_AI_OCR_PROCESSOR_ID=
DOCUMENT_AI_LAYOUT_PROCESSOR_ID=

DOCUMENT_AI_INPUT_BUCKET=indexa-mini-docai-input-dev
DOCUMENT_AI_OUTPUT_BUCKET=indexa-mini-docai-output-dev

DRIVE_SHARED_DRIVE_ID=0AJz8qxz4CqI6Uk9PVA

EXTRACTION_MAX_ONLINE_FILE_MB=40
EXTRACTION_USE_BATCH_FOR_LARGE_FILES=true
EXTRACTION_MARK_UNREADABLE_ON_DOCAI_FAILURE=true
```

### Dependencias Node/NestJS

Dependencias esperadas:

- `@google-cloud/documentai`
- `@google-cloud/storage`
- Cliente Google Drive ya usado por inventario/ingesta.
- Parser local para DOCX.
- Parser local para XLSX.
- Parser local para XML.
- Parser local para texto plano/CSV/JSON.

### Base de datos

PVTT-217 debe soportar:

- Estado de extracción por documento.
- Método de extracción usado.
- Errores de extracción.
- Warnings.
- Conteo de páginas/secciones/tablas.
- Hash de texto normalizado si existe.
- Bandera `readyForChunking`.
- Bandera `readyForEmbedding`.

Estados recomendados:

```text
pending
extracting
extracted
not_readable
unsupported
failed
```

Métodos recomendados:

```text
drive_export
local_parser
document_ai_ocr
document_ai_layout
metadata_only
```

### Observabilidad

Registrar por archivo:

- `correlationId`
- `driveFileId`
- `mimeType`
- `sourcePath`
- `extractionMethod`
- `processorId`, si aplica
- `processorVersion`, si aplica
- duración
- tamaño
- páginas procesadas
- status final
- error code sanitizado
- retryable
- warnings

Métricas mínimas:

- documentos procesados
- documentos extraídos correctamente
- documentos no legibles
- documentos no soportados
- fallos Document AI
- latencia por método
- costo estimado por páginas Document AI
- páginas procesadas por OCR
- páginas procesadas por Layout Parser

---

## 11. Decisión final

Para PVTT-218 se aprueba la siguiente estrategia:

- Extractor local o Drive export para archivos simples.
- Document AI para todo documento no simple, visual, escaneado, PDF, imagen o con layout relevante.
- Enterprise Document OCR como procesador Document AI principal.
- Layout Parser como procesador secundario para documentos donde el layout sea importante.
- Form Parser, Custom Extractor, Custom Classifier y Custom Splitter quedan fuera del alcance inicial.
- Si Document AI falla, el archivo se marca como no legible y se conserva metadata/nombre/ruta.
- Los documentos no legibles no pasan a chunking, embeddings ni Vector Search.
- La metadata mínima definida en esta estrategia será contrato de entrada para PVTT-216 y PVTT-217.

[1]: https://cloud.google.com/document-ai/docs/file-types 'Supported Files  |  Document AI  |  Google Cloud Documentation'
[2]: https://cloud.google.com/document-ai/docs/processors-list 'Processor list  |  Document AI  |  Google Cloud Documentation'
[3]: https://docs.cloud.google.com/document-ai/limits 'Limits  |  Document AI  |  Google Cloud Documentation'
[4]: https://cloud.google.com/document-ai/pricing 'Pricing  |  Document AI  |  Google Cloud'
[5]: https://cloud.google.com/document-ai/docs/setup 'Quickstart: Set up the Document AI API  |  Google Cloud Documentation'
[6]: https://cloud.google.com/document-ai/docs/create-processor 'Creating and managing processors  |  Document AI  |  Google Cloud Documentation'
[7]: https://cloud.google.com/document-ai/docs/send-request 'Send a processing request  |  Document AI  |  Google Cloud Documentation'
[8]: https://cloud.google.com/document-ai/docs/regions 'Regional and multi-regional support  |  Document AI  |  Google Cloud Documentation'

---

## 12. Contrato normalizado de salida (ExtractedDocument)

Definido en `packages/contracts/src/extraction.ts`. Este es el contrato que PVTT-216 debe producir por cada archivo procesado.

```ts
interface ExtractedDocument {
  driveFileId: string;
  fileName: string;
  mimeType: string;
  sourcePath: string;
  webViewLink?: string;
  modifiedTime?: string;
  size?: string;
  extractionStatus: ExtractionStatus;
  extractionMethod: ExtractionMethod;
  text?: string;
  pages?: ExtractedPage[];
  sections?: ExtractedSection[];
  tables?: ExtractedTable[];
  metadata: Record<string, unknown>;
  warnings: string[];
  error?: ExtractionError;
}
```

### Tipos asociados

- **ExtractionMethod**: `'drive_export' | 'local_parser' | 'document_ai_ocr' | 'document_ai_layout' | 'metadata_only'`
- **ExtractionStatus**: `'pending' | 'extracting' | 'extracted' | 'not_readable' | 'unsupported' | 'failed'`

### Helpers

- `isReadyForChunking(doc)` — true solo si `extracted` y tiene texto.
- `isTerminalExtractionStatus(status)` — true para `not_readable`, `unsupported`, `failed`.

---

## 13. Implementación del resolver

Definido en `packages/ai/src/extraction-resolver.ts`.

- `resolveExtractionMethod(mimeType, config?)` — función pura que implementa la matriz formato→extractor.
- Soporta overrides vía configuración (`forceDocumentAiLayout`, `forceLocalParser`, `preferLayoutForPdf`).

---

## 14. Wrapper Document AI

Definido en `packages/ai/src/document-ai-client.ts`.

- Envuelve `@google-cloud/documentai`.
- Selecciona procesador OCR o Layout según configuración.
- Normaliza respuesta a `DocumentAiResult` (texto, páginas, tablas, confidence).
- Mapea errores a `ExtractionError` con códigos semánticos (`DOCAI_TIMEOUT`, `DOCAI_QUOTA_EXCEEDED`, etc.).
- Nunca propaga stack traces ni contenido sensible.

### Variables de entorno requeridas

```env
DOCUMENT_AI_PROJECT_ID=potent-comfort-487200-u2
DOCUMENT_AI_LOCATION=us
DOCUMENT_AI_OCR_PROCESSOR_ID=<ocr_processor_id>
DOCUMENT_AI_LAYOUT_PROCESSOR_ID=<layout_processor_id>
DOCUMENT_AI_INPUT_BUCKET=indexa-mini-docai-input-dev   # opcional
DOCUMENT_AI_OUTPUT_BUCKET=indexa-mini-docai-output-dev # opcional
```

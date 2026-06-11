// ─── DocumentCategory ──────────────────────────────────────────────────────────
/**
 * Document type classification for fiscal-accounting documents.
 * Covers the primary document types handled by the accounting firm.
 */
export type DocumentCategory =
	| 'factura'
	| 'complemento_pago'
	| 'nota_credito'
	| 'nota_debito'
	| 'recibo_nomina'
	| 'declaracion_fiscal'
	| 'acuse_sat'
	| 'constancia_situacion_fiscal'
	| 'contrato'
	| 'poliza_contable'
	| 'estado_cuenta'
	| 'balance_general'
	| 'estado_resultados'
	| 'dictamen'
	| 'carta_poder'
	| 'acta_constitutiva'
	| 'aviso_privacidad'
	| 'opinion_cumplimiento'
	| 'documento_general'
	| 'otro';

/** All valid document categories for runtime validation. */
export const DOCUMENT_CATEGORIES: readonly DocumentCategory[] = [
	'factura',
	'complemento_pago',
	'nota_credito',
	'nota_debito',
	'recibo_nomina',
	'declaracion_fiscal',
	'acuse_sat',
	'constancia_situacion_fiscal',
	'contrato',
	'poliza_contable',
	'estado_cuenta',
	'balance_general',
	'estado_resultados',
	'dictamen',
	'carta_poder',
	'acta_constitutiva',
	'aviso_privacidad',
	'opinion_cumplimiento',
	'documento_general',
	'otro',
] as const;

// ─── FiscalPeriodMetadata ──────────────────────────────────────────────────────
/**
 * Temporal context for fiscal documents.
 * Supports filtering by year, month, quarter, and fiscal period.
 */
export interface FiscalPeriodMetadata {
	/** Fiscal year (e.g. 2024, 2025). */
	readonly year: number;
	/** Month (1-12) if applicable. */
	readonly month?: number;
	/** Quarter (1-4) if applicable. */
	readonly quarter?: number;
	/** Fiscal period label (e.g. "Enero 2025", "Q3 2024"). */
	readonly periodLabel?: string;
}

// ─── ClientMetadata ────────────────────────────────────────────────────────────
/**
 * Client identification for document ownership and filtering.
 * Represents the taxpayer or business entity the document belongs to.
 */
export interface ClientMetadata {
	/** RFC (Registro Federal de Contribuyentes). */
	readonly rfc: string;
	/** Legal business name (razón social). */
	readonly razonSocial: string;
	/** Common/commercial name if different from razón social. */
	readonly nombreComercial?: string;
	/** Internal client identifier in the firm's system if available. */
	readonly clientId?: string;
}

// ─── DocumentMetadata ──────────────────────────────────────────────────────────
/**
 * Structured fiscal-accounting metadata attached to a document.
 * Powers exact-match filters, scoring, and analytics in search.
 */
export interface DocumentMetadata {
	/** Document type classification. */
	readonly category: DocumentCategory;
	/** Fiscal period context. */
	readonly fiscalPeriod?: FiscalPeriodMetadata;
	/** Client/taxpayer identification. */
	readonly client?: ClientMetadata;
	/** Responsible area within the firm. */
	readonly areaResponsable?: string;
	/** Folder/subfolder in the drive structure. */
	readonly carpeta?: string;
	/** MIME type (mirrors source but kept here for filter convenience). */
	readonly mimeType?: string;
	/** Additional unstructured tags for flexible classification. */
	readonly tags?: readonly string[];
}

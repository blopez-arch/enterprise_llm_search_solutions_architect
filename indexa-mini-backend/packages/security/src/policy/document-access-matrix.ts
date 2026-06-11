import type { AccessMatrixRule } from './types.js';

/**
 * Declarative document access matrix aligned with PVTT-210.
 *
 * Rules are evaluated in order; first match wins.
 * If no rule matches, default-deny applies (only direccion/superadmin).
 *
 * Matrix source: PVTT-210 task description (Matriz de acceso documental).
 */
export const DOCUMENT_ACCESS_MATRIX: readonly AccessMatrixRule[] = [
	// ─── Contabilidad/Fiscal ──────────────────────────────────────────────────
	{
		roles: ['contabilidad_fiscal'],
		domains: ['contabilidad_fiscal'],
		actions: ['read', 'write'],
	},

	// ─── Tesorería / Bancario ────────────────────────────────────────────────
	{
		roles: ['tesoreria'],
		domains: ['tesoreria'],
		classifications: ['banking', 'general'],
		actions: ['read', 'write'],
	},

	// ─── Nómina / IMSS ───────────────────────────────────────────────────────
	{
		roles: ['nomina_imss'],
		domains: ['nomina_imss'],
		classifications: ['payroll', 'general'],
		actions: ['read', 'write'],
	},

	// ─── Legal / Compliance ──────────────────────────────────────────────────
	{
		roles: ['legal_compliance'],
		domains: ['legal_compliance'],
		classifications: ['legal_sensitive', 'confidential', 'general'],
		actions: ['read', 'write'],
	},

	// ─── Operación ───────────────────────────────────────────────────────────
	{
		roles: ['operacion'],
		domains: ['operacion'],
		classifications: ['general', 'confidential'],
		actions: ['read', 'write'],
	},

	// ─── IT Ops — manage/operations but NOT read sensitive content ────────────
	{
		roles: ['it_ops'],
		domains: ['it_ops'],
		actions: ['read', 'write', 'manage'],
	},
	{
		roles: ['it_ops'],
		domains: [
			'operacion',
			'contabilidad_fiscal',
			'tesoreria',
			'nomina_imss',
			'legal_compliance',
			'general',
		],
		classifications: ['general'],
		actions: ['manage'],
	},

	// ─── General domain — accessible to all roles (non-sensitive) ────────────
	{
		roles: [
			'direccion',
			'it_ops',
			'operacion',
			'tesoreria',
			'contabilidad_fiscal',
			'nomina_imss',
			'legal_compliance',
			'superadmin',
		],
		domains: ['general'],
		classifications: ['general'],
		actions: ['read'],
	},

	// ─── Dirección — full access to everything ───────────────────────────────
	{
		roles: ['direccion'],
		domains: [
			'operacion',
			'tesoreria',
			'contabilidad_fiscal',
			'nomina_imss',
			'legal_compliance',
			'it_ops',
			'general',
		],
		actions: ['read', 'write', 'manage', 'approve', 'audit'],
	},

	// ─── Superadmin — bypass, equivalent to all roles ────────────────────────
	{
		roles: ['superadmin'],
		domains: [
			'operacion',
			'tesoreria',
			'contabilidad_fiscal',
			'nomina_imss',
			'legal_compliance',
			'it_ops',
			'general',
		],
		actions: ['read', 'write', 'manage', 'approve', 'audit'],
	},
] as const;

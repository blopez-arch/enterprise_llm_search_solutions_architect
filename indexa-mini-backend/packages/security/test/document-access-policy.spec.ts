import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DocumentAccessPolicyService } from '../src/policy/document-access-policy.service';
import type { DocumentAccessQuery } from '../src/policy/types';
import type { AccessRoleTag } from '@indexa/contracts';

const service = new DocumentAccessPolicyService();

// Helper to create document metadata
function doc(
	businessDomain: DocumentAccessQuery['businessDomain'],
	sensitivityClassification: DocumentAccessQuery['sensitivityClassification'],
	documentType?: string,
): DocumentAccessQuery {
	return { businessDomain, sensitivityClassification, documentType };
}

describe('DocumentAccessPolicyService', () => {
	describe('Acceptance criteria from PVTT-210 matrix', () => {
		it('tesoreria can read banking documents (estado de cuenta)', () => {
			const result = service.canAccess(
				['tesoreria'],
				doc('tesoreria', 'banking'),
				'read',
			);
			assert.equal(result.allowed, true);
		});

		it('contabilidad_fiscal CANNOT read banking documents', () => {
			const result = service.canAccess(
				['contabilidad_fiscal'],
				doc('tesoreria', 'banking'),
				'read',
			);
			assert.equal(result.allowed, false);
		});

		it('nomina_imss can read payroll documents (SIPARE)', () => {
			const result = service.canAccess(
				['nomina_imss'],
				doc('nomina_imss', 'payroll'),
				'read',
			);
			assert.equal(result.allowed, true);
		});

		it('operacion CANNOT read payroll documents', () => {
			const result = service.canAccess(
				['operacion'],
				doc('nomina_imss', 'payroll'),
				'read',
			);
			assert.equal(result.allowed, false);
		});

		it('legal_compliance can read legal sensitive documents (contratos)', () => {
			const result = service.canAccess(
				['legal_compliance'],
				doc('legal_compliance', 'legal_sensitive'),
				'read',
			);
			assert.equal(result.allowed, true);
		});

		it('tesoreria CANNOT read legal sensitive documents', () => {
			const result = service.canAccess(
				['tesoreria'],
				doc('legal_compliance', 'legal_sensitive'),
				'read',
			);
			assert.equal(result.allowed, false);
		});

		it('it_ops can manage Drive sources (reindex)', () => {
			const result = service.canAccess(
				['it_ops'],
				doc('it_ops', 'general'),
				'manage',
			);
			assert.equal(result.allowed, true);
		});

		it('it_ops CANNOT approve/delete documents', () => {
			const result = service.canAccess(
				['it_ops'],
				doc('it_ops', 'general'),
				'approve',
			);
			assert.equal(result.allowed, false);
		});

		it('direccion can approve/delete documents', () => {
			const result = service.canAccess(
				['direccion'],
				doc('contabilidad_fiscal', 'confidential'),
				'approve',
			);
			assert.equal(result.allowed, true);
		});

		it('user without valid role is denied on search', () => {
			// An empty roles array means no valid role
			const result = service.canAccess(
				[] as unknown as AccessRoleTag[],
				doc('contabilidad_fiscal', 'general'),
				'read',
			);
			assert.equal(result.allowed, false);
		});

		it('document without classification (default deny) blocks non-privileged', () => {
			// admin_only classification = only direccion/superadmin
			const result = service.canAccess(
				['operacion'],
				doc('contabilidad_fiscal', 'admin_only'),
				'read',
			);
			assert.equal(result.allowed, false);
		});

		it('direccion can access document with admin_only classification', () => {
			const result = service.canAccess(
				['direccion'],
				doc('contabilidad_fiscal', 'admin_only'),
				'read',
			);
			assert.equal(result.allowed, true);
		});
	});

	describe('Default deny behavior', () => {
		it('unknown domain with general classification is denied for non-privileged', () => {
			const result = service.canAccess(
				['operacion'],
				doc('it_ops', 'general'),
				'read',
			);
			assert.equal(result.allowed, false);
		});

		it('superadmin bypasses all restrictions', () => {
			const result = service.canAccess(
				['superadmin'],
				doc('legal_compliance', 'legal_sensitive'),
				'read',
			);
			assert.equal(result.allowed, true);
		});

		it('superadmin can approve on any domain', () => {
			const result = service.canAccess(
				['superadmin'],
				doc('nomina_imss', 'payroll'),
				'approve',
			);
			assert.equal(result.allowed, true);
		});
	});

	describe('canRead convenience method', () => {
		it('returns true for allowed read', () => {
			assert.equal(
				service.canRead(['tesoreria'], doc('tesoreria', 'banking')),
				true,
			);
		});

		it('returns false for denied read', () => {
			assert.equal(
				service.canRead(['operacion'], doc('tesoreria', 'banking')),
				false,
			);
		});
	});

	describe('filterAccessible', () => {
		const docs = [
			doc('tesoreria', 'banking'),
			doc('nomina_imss', 'payroll'),
			doc('contabilidad_fiscal', 'general'),
			doc('legal_compliance', 'legal_sensitive'),
		];

		it('tesoreria only sees tesoreria documents', () => {
			const result = service.filterAccessible(['tesoreria'], docs);
			assert.equal(result.length, 1);
			assert.equal(result[0].businessDomain, 'tesoreria');
		});

		it('direccion sees all documents', () => {
			const result = service.filterAccessible(['direccion'], docs);
			assert.equal(result.length, 4);
		});

		it('contabilidad_fiscal sees fiscal documents', () => {
			const result = service.filterAccessible(
				['contabilidad_fiscal'],
				docs,
			);
			assert.equal(result.length, 1);
			assert.equal(result[0].businessDomain, 'contabilidad_fiscal');
		});
	});

	describe('Multi-role support', () => {
		it('user with multiple roles gets combined access', () => {
			const roles: AccessRoleTag[] = ['tesoreria', 'contabilidad_fiscal'];
			const tesoreriaDoc = doc('tesoreria', 'banking');
			const fiscalDoc = doc('contabilidad_fiscal', 'general');

			assert.equal(service.canRead(roles, tesoreriaDoc), true);
			assert.equal(service.canRead(roles, fiscalDoc), true);
		});
	});

	describe('Write and manage actions', () => {
		it('contabilidad_fiscal can write to fiscal documents', () => {
			const result = service.canAccess(
				['contabilidad_fiscal'],
				doc('contabilidad_fiscal', 'general'),
				'write',
			);
			assert.equal(result.allowed, true);
		});

		it('contabilidad_fiscal cannot manage fiscal documents', () => {
			const result = service.canAccess(
				['contabilidad_fiscal'],
				doc('contabilidad_fiscal', 'general'),
				'manage',
			);
			assert.equal(result.allowed, false);
		});

		it('it_ops can manage general domain documents', () => {
			const result = service.canAccess(
				['it_ops'],
				doc('contabilidad_fiscal', 'general'),
				'manage',
			);
			assert.equal(result.allowed, true);
		});
	});
});

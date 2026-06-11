import { randomUUID } from 'node:crypto';

import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
} from 'vitest';

import { DatabaseService } from '@indexa/database';

import { lexicalSearch } from '../src/lexical-search.service.js';
import type { LexicalSearchPrismaClient } from '../src/lexical-search.types.js';

const databaseUrl =
	process.env.LEXICAL_SEARCH_DATABASE_URL ?? process.env.DATABASE_URL;
const describeIntegration = databaseUrl ? describe : describe.skip;

interface TestPrisma extends LexicalSearchPrismaClient {
	$executeRaw<T = unknown>(
		query: TemplateStringsArray | unknown,
		...values: unknown[]
	): Promise<T>;
}

interface FixtureIds {
	readonly suffix: string;
	readonly tenantId: string;
	readonly sharedDriveAId: string;
	readonly sharedDriveBId: string;
	readonly folderAId: string;
	readonly folderBId: string;
	readonly clientAId: string;
	readonly clientBId: string;
	readonly fiscalPeriodAId: string;
	readonly fiscalPeriodBId: string;
	readonly categoryAId: string;
	readonly categoryBId: string;
	readonly categoryACode: string;
	readonly categoryBCode: string;
	readonly sourceFileAId: string;
	readonly sourceFileBId: string;
	readonly documentAId: string;
	readonly documentBId: string;
	readonly versionAId: string;
	readonly versionBId: string;
	readonly chunkAId: string;
	readonly chunkBId: string;
	readonly staleChunkId: string;
}

describeIntegration('lexicalSearch integration', () => {
	let previousDatabaseUrl: string | undefined;
	let database: DatabaseService;
	let prisma: TestPrisma;
	let ids: FixtureIds;

	beforeAll(async () => {
		previousDatabaseUrl = process.env.DATABASE_URL;
		process.env.DATABASE_URL = databaseUrl;
		database = new DatabaseService();
		await database.onModuleInit();
		prisma = database.client as unknown as TestPrisma;
	});

	afterAll(async () => {
		await database.onModuleDestroy();
		process.env.DATABASE_URL = previousDatabaseUrl;
	});

	beforeEach(async () => {
		ids = createFixtureIds();
		await seedFixture(prisma, ids);
	});

	afterEach(async () => {
		await cleanupFixture(prisma, ids);
	});

	it('finds chunks with PostgreSQL full-text search and returns normalized metadata', async () => {
		const results = await lexicalSearch(prisma, {
			query: 'IVA acreditable',
			limit: 10,
		});

		const hit = results.find((result) => result.chunkId === ids.chunkAId);

		expect(hit).toBeDefined();
		expect(hit?.lexicalScore).toBeGreaterThan(0);
		expect(hit?.documentId).toBe(ids.documentAId);
		expect(hit?.driveFileId).toBe(`drive-file-a-${ids.suffix}`);
		expect(hit?.documentType).toBe(ids.categoryACode);
		expect(hit?.clientId).toBe(ids.clientAId);
		expect(hit?.rfc).toBe('AAA010101AAA');
		expect(hit?.year).toBe(2024);
		expect(hit?.period).toBe('2024-03');
		expect(hit?.sourcePath).toBe(
			'/Clientes/ACME/Fiscal/declaracion-iva.pdf',
		);
		expect(hit?.mimeType).toBe('application/pdf');
	});

	it('combines exact metadata filters and excludes content outside filters', async () => {
		const results = await lexicalSearch(prisma, {
			query: 'IVA',
			filters: {
				clientId: ids.clientAId,
				rfc: 'AAA010101AAA',
				year: 2024,
				period: '2024-03',
				documentType: ids.categoryACode,
				sourceDriveId: ids.sharedDriveAId,
				folderId: ids.folderAId,
				sourcePath: '/Clientes/ACME/Fiscal',
				mimeType: 'application/pdf',
				dateFrom: '2024-03-01T00:00:00.000Z',
				dateTo: '2024-03-31T23:59:59.999Z',
			},
			limit: 10,
		});

		expect(results.map((result) => result.chunkId)).toEqual([ids.chunkAId]);
		expect(results.some((result) => result.chunkId === ids.chunkBId)).toBe(
			false,
		);
		expect(
			results.some((result) => result.chunkId === ids.staleChunkId),
		).toBe(false);
	});

	it('returns an empty array when no lexical result matches', async () => {
		const results = await lexicalSearch(prisma, {
			query: 'concepto inexistente zyxwv',
			filters: { clientId: ids.clientAId },
		});

		expect(results).toEqual([]);
	});

	it('supports filters-only exact match with zero lexical score', async () => {
		const results = await lexicalSearch(prisma, {
			filters: {
				clientId: ids.clientBId,
				rfc: 'BBB010101BBB',
				documentType: ids.categoryBCode,
			},
			limit: 10,
		});

		expect(results.map((result) => result.chunkId)).toEqual([ids.chunkBId]);
		expect(results[0]?.lexicalScore).toBe(0);
	});
});

function createFixtureIds(): FixtureIds {
	const suffix = randomUUID().slice(0, 8);

	return {
		suffix,
		tenantId: randomUUID(),
		sharedDriveAId: randomUUID(),
		sharedDriveBId: randomUUID(),
		folderAId: randomUUID(),
		folderBId: randomUUID(),
		clientAId: randomUUID(),
		clientBId: randomUUID(),
		fiscalPeriodAId: randomUUID(),
		fiscalPeriodBId: randomUUID(),
		categoryAId: randomUUID(),
		categoryBId: randomUUID(),
		categoryACode: `tax_return_${suffix}`,
		categoryBCode: `payroll_${suffix}`,
		sourceFileAId: randomUUID(),
		sourceFileBId: randomUUID(),
		documentAId: randomUUID(),
		documentBId: randomUUID(),
		versionAId: randomUUID(),
		versionBId: randomUUID(),
		chunkAId: randomUUID(),
		chunkBId: randomUUID(),
		staleChunkId: randomUUID(),
	};
}

async function seedFixture(prisma: TestPrisma, ids: FixtureIds): Promise<void> {
	await prisma.$executeRaw`
		INSERT INTO tenants (tenant_id, name, key)
		VALUES (${ids.tenantId}::uuid, ${`Tenant ${ids.suffix}`}, ${`tenant_${ids.suffix}`})
	`;

	await prisma.$executeRaw`
		INSERT INTO shared_drives (shared_drive_id, tenant_id, drive_id, name)
		VALUES
			(${ids.sharedDriveAId}::uuid, ${ids.tenantId}::uuid, ${`drive-a-${ids.suffix}`}, 'Fiscal Drive'),
			(${ids.sharedDriveBId}::uuid, ${ids.tenantId}::uuid, ${`drive-b-${ids.suffix}`}, 'Payroll Drive')
	`;

	await prisma.$executeRaw`
		INSERT INTO drive_folders (
			folder_id,
			tenant_id,
			shared_drive_id,
			drive_folder_id,
			name,
			path
		)
		VALUES
			(${ids.folderAId}::uuid, ${ids.tenantId}::uuid, ${ids.sharedDriveAId}::uuid, ${`folder-a-${ids.suffix}`}, 'Fiscal', '/Clientes/ACME/Fiscal'),
			(${ids.folderBId}::uuid, ${ids.tenantId}::uuid, ${ids.sharedDriveBId}::uuid, ${`folder-b-${ids.suffix}`}, 'Nomina', '/Clientes/Beta/Nomina')
	`;

	await prisma.$executeRaw`
		INSERT INTO clients (client_id, tenant_id, rfc, short_name)
		VALUES
			(${ids.clientAId}::uuid, ${ids.tenantId}::uuid, 'AAA010101AAA', 'ACME'),
			(${ids.clientBId}::uuid, ${ids.tenantId}::uuid, 'BBB010101BBB', 'Beta')
	`;

	await prisma.$executeRaw`
		INSERT INTO fiscal_periods (
			fiscal_period_id,
			tenant_id,
			fiscal_year,
			fiscal_month,
			start_date,
			end_date
		)
		VALUES
			(${ids.fiscalPeriodAId}::uuid, ${ids.tenantId}::uuid, 2024, 3, '2024-03-01'::date, '2024-03-31'::date),
			(${ids.fiscalPeriodBId}::uuid, ${ids.tenantId}::uuid, 2023, 1, '2023-01-01'::date, '2023-01-31'::date)
	`;

	await prisma.$executeRaw`
		INSERT INTO document_categories (document_category_id, code, name)
		VALUES
			(${ids.categoryAId}::uuid, ${ids.categoryACode}, 'Tax Return'),
			(${ids.categoryBId}::uuid, ${ids.categoryBCode}, 'Payroll')
	`;

	await prisma.$executeRaw`
		INSERT INTO source_files (
			source_file_id,
			tenant_id,
			drive_file_id,
			shared_drive_id,
			folder_id,
			name,
			mime_type,
			size_bytes,
			modified_time,
			path
		)
		VALUES
			(${ids.sourceFileAId}::uuid, ${ids.tenantId}::uuid, ${`drive-file-a-${ids.suffix}`}, ${ids.sharedDriveAId}::uuid, ${ids.folderAId}::uuid, 'declaracion-iva.pdf', 'application/pdf', 1024, '2024-03-15T12:00:00.000Z'::timestamp, '/Clientes/ACME/Fiscal/declaracion-iva.pdf'),
			(${ids.sourceFileBId}::uuid, ${ids.tenantId}::uuid, ${`drive-file-b-${ids.suffix}`}, ${ids.sharedDriveBId}::uuid, ${ids.folderBId}::uuid, 'nomina.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 2048, '2023-01-20T12:00:00.000Z'::timestamp, '/Clientes/Beta/Nomina/nomina.xlsx')
	`;

	await prisma.$executeRaw`
		INSERT INTO documents (
			document_id,
			tenant_id,
			source_file_id,
			client_id,
			document_category_id,
			fiscal_period_id,
			title,
			current_status,
			is_searchable
		)
		VALUES
			(${ids.documentAId}::uuid, ${ids.tenantId}::uuid, ${ids.sourceFileAId}::uuid, ${ids.clientAId}::uuid, ${ids.categoryAId}::uuid, ${ids.fiscalPeriodAId}::uuid, 'Declaracion IVA ACME', 'ready', true),
			(${ids.documentBId}::uuid, ${ids.tenantId}::uuid, ${ids.sourceFileBId}::uuid, ${ids.clientBId}::uuid, ${ids.categoryBId}::uuid, ${ids.fiscalPeriodBId}::uuid, 'Nomina Beta', 'ready', true)
	`;

	await prisma.$executeRaw`
		INSERT INTO document_versions (
			document_version_id,
			document_id,
			modified_time,
			version_number
		)
		VALUES
			(${ids.versionAId}::uuid, ${ids.documentAId}::uuid, '2024-03-15T12:00:00.000Z'::timestamp, 1),
			(${ids.versionBId}::uuid, ${ids.documentBId}::uuid, '2023-01-20T12:00:00.000Z'::timestamp, 1)
	`;

	await prisma.$executeRaw`
		INSERT INTO semantic_chunks (
			chunk_id,
			document_id,
			document_version_id,
			ordinal,
			text,
			metadata,
			ready_for_embedding,
			status,
			page_start,
			page_end,
			heading
		)
		VALUES
			(${ids.chunkAId}::uuid, ${ids.documentAId}::uuid, ${ids.versionAId}::uuid, 0, 'Declaracion mensual de IVA acreditable y trasladado del cliente ACME.', ${JSON.stringify({ fixture: 'a' })}::jsonb, true, 'active', 1, 2, 'IVA'),
			(${ids.staleChunkId}::uuid, ${ids.documentAId}::uuid, ${ids.versionAId}::uuid, 1, 'IVA fuera de estado activo que no debe regresar.', ${JSON.stringify({ fixture: 'stale' })}::jsonb, true, 'stale', 3, 3, 'Stale'),
			(${ids.chunkBId}::uuid, ${ids.documentBId}::uuid, ${ids.versionBId}::uuid, 0, 'Recibo de nomina con sueldos y retenciones del periodo enero.', ${JSON.stringify({ fixture: 'b' })}::jsonb, true, 'active', 1, 1, 'Nomina')
	`;
}

async function cleanupFixture(
	prisma: TestPrisma,
	ids: FixtureIds,
): Promise<void> {
	await prisma.$executeRaw`
		DELETE FROM semantic_chunks
		WHERE chunk_id IN (${ids.chunkAId}::uuid, ${ids.chunkBId}::uuid, ${ids.staleChunkId}::uuid)
	`;
	await prisma.$executeRaw`
		DELETE FROM document_versions
		WHERE document_version_id IN (${ids.versionAId}::uuid, ${ids.versionBId}::uuid)
	`;
	await prisma.$executeRaw`
		DELETE FROM documents
		WHERE document_id IN (${ids.documentAId}::uuid, ${ids.documentBId}::uuid)
	`;
	await prisma.$executeRaw`
		DELETE FROM source_files
		WHERE source_file_id IN (${ids.sourceFileAId}::uuid, ${ids.sourceFileBId}::uuid)
	`;
	await prisma.$executeRaw`
		DELETE FROM drive_folders
		WHERE folder_id IN (${ids.folderAId}::uuid, ${ids.folderBId}::uuid)
	`;
	await prisma.$executeRaw`
		DELETE FROM shared_drives
		WHERE shared_drive_id IN (${ids.sharedDriveAId}::uuid, ${ids.sharedDriveBId}::uuid)
	`;
	await prisma.$executeRaw`
		DELETE FROM clients
		WHERE client_id IN (${ids.clientAId}::uuid, ${ids.clientBId}::uuid)
	`;
	await prisma.$executeRaw`
		DELETE FROM fiscal_periods
		WHERE fiscal_period_id IN (${ids.fiscalPeriodAId}::uuid, ${ids.fiscalPeriodBId}::uuid)
	`;
	await prisma.$executeRaw`
		DELETE FROM document_categories
		WHERE document_category_id IN (${ids.categoryAId}::uuid, ${ids.categoryBId}::uuid)
	`;
	await prisma.$executeRaw`
		DELETE FROM tenants
		WHERE tenant_id = ${ids.tenantId}::uuid
	`;
}

import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';
import pg from 'pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { parseDatabaseUrl } from '../src/utils';

const pool = new pg.Pool({
	connectionString: parseDatabaseUrl(process.env.DATABASE_URL!),
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
	console.log('🌱 Seeding database...');

	// Dev tenant
	const tenant = await prisma.tenant.upsert({
		where: { key: 'dev-despacho' },
		update: {},
		create: {
			name: 'Despacho Desarrollo',
			key: 'dev-despacho',
			timezone: 'America/Mexico_City',
			defaultClassification: 'internal',
			status: 'active',
		},
	});

	console.log(`  ✔ Tenant: ${tenant.name} (${tenant.tenantId})`);

	// Dev user
	const user = await prisma.user.upsert({
		where: {
			tenantId_email: {
				tenantId: tenant.tenantId,
				email: 'dev@indexa.local',
			},
		},
		update: {},
		create: {
			tenantId: tenant.tenantId,
			email: 'dev@indexa.local',
			displayName: 'Dev User',
			userType: 'human',
			status: 'active',
		},
	});

	console.log(`  ✔ User: ${user.displayName} (${user.userId})`);

	// Pipeline stages (from ERD)
	const stages = [
		{
			code: 'discovery',
			name: 'Discovery',
			stageOrder: 1,
			description: 'File discovery from Google Drive',
		},
		{
			code: 'extraction',
			name: 'Extraction',
			stageOrder: 2,
			description: 'Text extraction from documents',
		},
		{
			code: 'normalization',
			name: 'Normalization',
			stageOrder: 3,
			description: 'Text cleaning and normalization',
		},
		{
			code: 'chunking',
			name: 'Chunking',
			stageOrder: 4,
			description: 'Semantic chunking of normalized text',
		},
		{
			code: 'embedding',
			name: 'Embedding',
			stageOrder: 5,
			description: 'Vector embedding generation',
		},
		{
			code: 'indexing',
			name: 'Indexing',
			stageOrder: 6,
			description: 'Vector index upsert',
		},
	];

	for (const stage of stages) {
		await prisma.pipelineStage.upsert({
			where: { code: stage.code },
			update: {},
			create: stage,
		});
	}

	console.log(`  ✔ Pipeline stages: ${stages.length} seeded`);

	// Shared Drive "indexa" for ingestion
	const sharedDrive = await prisma.sharedDrive.upsert({
		where: {
			tenantId_driveId: {
				tenantId: tenant.tenantId,
				driveId: '0AJz8qxz4CqI6Uk9PVA',
			},
		},
		update: {},
		create: {
			tenantId: tenant.tenantId,
			driveId: '0AJz8qxz4CqI6Uk9PVA',
			name: 'indexa',
			enabled: true,
			status: 'active',
		},
	});

	console.log(
		`  ✔ SharedDrive: ${sharedDrive.name} (${sharedDrive.driveId})`,
	);

	// Vector index for Vertex AI Vector Search
	const indexResourceName =
		process.env.INDEX_RESOURCE_NAME ??
		'projects/1040219671032/locations/us-central1/indexes/7269929101413056512';
	const vectorIndex = await prisma.vectorIndex.upsert({
		where: { indexName: indexResourceName },
		update: {},
		create: {
			provider: 'vertex_ai',
			indexName: indexResourceName,
			region: process.env.GCP_LOCATION ?? 'us-central1',
			dimension: 3072,
			distanceMetric:
				process.env.DISTANCE_MEASURE_TYPE ?? 'DOT_PRODUCT_DISTANCE',
			status: 'active',
		},
	});

	console.log(
		`  ✔ VectorIndex: ${vectorIndex.indexName} (${vectorIndex.vectorIndexId})`,
	);

	console.log('✅ Seed complete.');
}

main()
	.catch((e) => {
		console.error('❌ Seed failed:', e);
		process.exit(1);
	})
	.finally(async () => {
		await prisma.$disconnect();
		await pool.end();
	});

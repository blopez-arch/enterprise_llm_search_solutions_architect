import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { IngestionService } from '../src/ingestion.service.js';
import type { IDriveDiscoveryClient, DriveFileMetadata } from '@indexa/drive';
import type { IngestionWorkerConfig } from '../src/types.js';

function makeFakeFile(overrides: Partial<DriveFileMetadata> = {}): DriveFileMetadata {
	return {
		id: 'drive-file-1',
		name: 'test.pdf',
		mimeType: 'application/pdf',
		parents: ['folder-1'],
		modifiedTime: '2025-01-01T00:00:00Z',
		path: '/folder/test.pdf',
		isFolder: false,
		...overrides,
	};
}

function createMockDriveClient(batches: DriveFileMetadata[][]): IDriveDiscoveryClient {
	return {
		getSharedDrive: mock.fn(async () => ({ id: 'driveId', name: 'indexa' })),
		discoverFiles: function* () {
			for (const batch of batches) {
				yield Promise.resolve(batch);
			}
		} as any,
	};
}

function createMockDb() {
	return {
		client: {
			sharedDrive: { findFirst: mock.fn() },
			sourceFile: {
				findUnique: mock.fn(async () => null),
				create: mock.fn(async () => ({})),
				update: mock.fn(async () => ({})),
			},
			ingestionRun: {
				create: mock.fn(async () => ({ ingestionRunId: 'run-1' })),
				update: mock.fn(async () => ({})),
			},
			ingestionFileError: {
				create: mock.fn(async () => ({})),
			},
		},
	};
}

const CONFIG: IngestionWorkerConfig = {
	driveId: '0AJz8qxz4CqI6Uk9PVA',
	sharedDriveId: 'sd-uuid',
	tenantId: 'tenant-uuid',
	pageSize: 100,
};

describe('IngestionService', () => {
	let service: IngestionService;
	let mockDb: ReturnType<typeof createMockDb>;

	beforeEach(() => {
		mockDb = createMockDb();
		const sourceFileRepo = {
			upsert: mock.fn(async () => 'created' as const),
		};
		const runRepo = {
			create: mock.fn(async () => 'run-1'),
			start: mock.fn(async () => {}),
			complete: mock.fn(async () => {}),
			fail: mock.fn(async () => {}),
			recordFileError: mock.fn(async () => {}),
		};
		service = new IngestionService(
			mockDb as any,
			sourceFileRepo as any,
			runRepo as any,
		);
	});

	it('processes a single batch of files and completes the run', async () => {
		const files = [makeFakeFile(), makeFakeFile({ id: 'file-2', name: 'b.pdf' })];
		const client = createMockDriveClient([files]);

		const correlationId = await service.run(CONFIG, client);

		assert.ok(correlationId, 'should return correlationId');
		assert.equal(typeof correlationId, 'string');
	});

	it('handles empty drive with zero files', async () => {
		const client = createMockDriveClient([]);
		const correlationId = await service.run(CONFIG, client);
		assert.ok(correlationId);
	});

	it('continues processing after per-file errors', async () => {
		const files = [makeFakeFile(), makeFakeFile({ id: 'file-2' })];
		const client = createMockDriveClient([files]);

		// Override sourceFileRepo to throw on first file
		let callCount = 0;
		const sourceFileRepo = {
			upsert: mock.fn(async () => {
				callCount++;
				if (callCount === 1) throw new Error('DB connection error');
				return 'created' as const;
			}),
		};
		const runRepo = {
			create: mock.fn(async () => 'run-1'),
			start: mock.fn(async () => {}),
			complete: mock.fn(async () => {}),
			fail: mock.fn(async () => {}),
			recordFileError: mock.fn(async () => {}),
		};

		service = new IngestionService(mockDb as any, sourceFileRepo as any, runRepo as any);
		const correlationId = await service.run(CONFIG, client);

		assert.ok(correlationId);
		// Run should still complete (not throw)
		assert.equal((runRepo.complete.mock as any).callCount(), 1);
		assert.equal((runRepo.recordFileError.mock as any).callCount(), 1);
	});

	it('fails the run when drive client throws a fatal error', async () => {
		const client: IDriveDiscoveryClient = {
			getSharedDrive: mock.fn(async () => ({ id: 'driveId', name: 'indexa' })),
			discoverFiles: function* () {
				throw new Error('FATAL: network unreachable');
			} as any,
		};

		const runRepo = {
			create: mock.fn(async () => 'run-1'),
			start: mock.fn(async () => {}),
			complete: mock.fn(async () => {}),
			fail: mock.fn(async () => {}),
			recordFileError: mock.fn(async () => {}),
		};
		const sourceFileRepo = { upsert: mock.fn(async () => 'created' as const) };

		service = new IngestionService(mockDb as any, sourceFileRepo as any, runRepo as any);

		await assert.rejects(
			() => service.run(CONFIG, client),
			{ message: 'FATAL: network unreachable' },
		);
		assert.equal((runRepo.fail.mock as any).callCount(), 1);
	});
});

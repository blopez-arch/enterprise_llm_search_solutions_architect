import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DriveDiscoveryClient } from '../src/drive-client.js';
import {
	DriveAuthError,
	DriveNotFoundError,
	DriveRateLimitError,
} from '../src/errors.js';
import { DRIVE_FOLDER_MIME_TYPE } from '../src/types.js';

// Mock Drive API responses
function createMockDrive() {
	return {
		drives: {
			get: vi.fn(),
		},
		files: {
			list: vi.fn(),
		},
	};
}

function makeDriveFile(overrides: Record<string, unknown> = {}) {
	return {
		id: 'file-1',
		name: 'test.pdf',
		mimeType: 'application/pdf',
		parents: ['folder-1'],
		webViewLink: 'https://drive.google.com/file/d/file-1/view',
		size: '1024',
		modifiedTime: '2026-01-15T10:00:00.000Z',
		md5Checksum: 'abc123',
		version: '42',
		trashed: false,
		...overrides,
	};
}

function makeDriveFolder(id: string, name: string, parentId?: string) {
	return {
		id,
		name,
		mimeType: DRIVE_FOLDER_MIME_TYPE,
		parents: parentId ? [parentId] : [],
		modifiedTime: '2026-01-10T08:00:00.000Z',
		trashed: false,
	};
}

describe('DriveDiscoveryClient', () => {
	let mockDrive: ReturnType<typeof createMockDrive>;
	let client: DriveDiscoveryClient;

	beforeEach(() => {
		mockDrive = createMockDrive();
		client = new DriveDiscoveryClient({
			driveService: mockDrive as any,
			retryOptions: { maxAttempts: 0 },
		});
	});

	describe('getSharedDrive', () => {
		it('returns drive info for a valid drive ID', async () => {
			mockDrive.drives.get.mockResolvedValue({
				data: { id: 'drive-123', name: 'indexa' },
			});

			const result = await client.getSharedDrive('drive-123');

			expect(result).toEqual({ id: 'drive-123', name: 'indexa' });
			expect(mockDrive.drives.get).toHaveBeenCalledWith({
				driveId: 'drive-123',
				fields: 'id,name',
			});
		});

		it('throws DriveNotFoundError for 404', async () => {
			mockDrive.drives.get.mockRejectedValue({
				response: { status: 404 },
				message: 'Drive not found',
			});

			await expect(client.getSharedDrive('bad-id')).rejects.toThrow(
				DriveNotFoundError,
			);
		});

		it('throws DriveAuthError for 403', async () => {
			mockDrive.drives.get.mockRejectedValue({
				response: { status: 403 },
				message: 'Forbidden',
			});

			await expect(client.getSharedDrive('drive-123')).rejects.toThrow(
				DriveAuthError,
			);
		});
	});

	describe('discoverFiles', () => {
		it('discovers folders and files with correct paths', async () => {
			// First call: list folders
			mockDrive.files.list.mockResolvedValueOnce({
				data: {
					files: [
						makeDriveFolder('folder-1', 'Clientes'),
						makeDriveFolder('folder-2', 'RFC-ABC', 'folder-1'),
					],
					nextPageToken: null,
				},
			});

			// Second call: list files
			mockDrive.files.list.mockResolvedValueOnce({
				data: {
					files: [
						makeDriveFile({
							id: 'file-1',
							name: 'factura.pdf',
							parents: ['folder-2'],
						}),
						makeDriveFile({
							id: 'file-2',
							name: 'balance.xlsx',
							parents: ['folder-1'],
							mimeType:
								'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
						}),
					],
					nextPageToken: null,
				},
			});

			const results: any[] = [];
			for await (const batch of client.discoverFiles({
				driveId: 'drive-123',
			})) {
				results.push(...batch);
			}

			// Should have 2 folders + 2 files
			expect(results).toHaveLength(4);

			const folders = results.filter((r) => r.isFolder);
			const files = results.filter((r) => !r.isFolder);

			expect(folders).toHaveLength(2);
			expect(files).toHaveLength(2);

			// Check paths
			const clientesFolder = folders.find((f) => f.name === 'Clientes');
			expect(clientesFolder?.path).toBe('/Clientes');

			const rfcFolder = folders.find((f) => f.name === 'RFC-ABC');
			expect(rfcFolder?.path).toBe('/Clientes/RFC-ABC');

			const factura = files.find((f) => f.name === 'factura.pdf');
			expect(factura?.path).toBe('/Clientes/RFC-ABC/factura.pdf');

			const balance = files.find((f) => f.name === 'balance.xlsx');
			expect(balance?.path).toBe('/Clientes/balance.xlsx');
		});

		it('handles pagination correctly', async () => {
			// Page 1 of folders
			mockDrive.files.list.mockResolvedValueOnce({
				data: {
					files: [makeDriveFolder('folder-1', 'Page1Folder')],
					nextPageToken: 'token-2',
				},
			});

			// Page 2 of folders
			mockDrive.files.list.mockResolvedValueOnce({
				data: {
					files: [makeDriveFolder('folder-2', 'Page2Folder')],
					nextPageToken: null,
				},
			});

			// Files
			mockDrive.files.list.mockResolvedValueOnce({
				data: {
					files: [makeDriveFile({ parents: ['folder-1'] })],
					nextPageToken: null,
				},
			});

			const results: any[] = [];
			for await (const batch of client.discoverFiles({
				driveId: 'drive-123',
			})) {
				results.push(...batch);
			}

			// 2 folders + 1 file
			expect(results).toHaveLength(3);
			// Files.list called 3 times (2 for folders pagination, 1 for files)
			expect(mockDrive.files.list).toHaveBeenCalledTimes(3);
		});

		it('handles empty drive (no files or folders)', async () => {
			mockDrive.files.list.mockResolvedValueOnce({
				data: { files: [], nextPageToken: null },
			});
			mockDrive.files.list.mockResolvedValueOnce({
				data: { files: [], nextPageToken: null },
			});

			const results: any[] = [];
			for await (const batch of client.discoverFiles({
				driveId: 'drive-123',
			})) {
				results.push(...batch);
			}

			expect(results).toHaveLength(0);
		});

		it('handles file without md5Checksum (Google Docs native)', async () => {
			mockDrive.files.list.mockResolvedValueOnce({
				data: { files: [], nextPageToken: null },
			});
			mockDrive.files.list.mockResolvedValueOnce({
				data: {
					files: [
						makeDriveFile({
							id: 'gdoc-1',
							name: 'Notas.gdoc',
							mimeType: 'application/vnd.google-apps.document',
							md5Checksum: null,
							size: null,
							parents: [],
						}),
					],
					nextPageToken: null,
				},
			});

			const results: any[] = [];
			for await (const batch of client.discoverFiles({
				driveId: 'drive-123',
			})) {
				results.push(...batch);
			}

			expect(results).toHaveLength(1);
			expect(results[0].md5Checksum).toBeUndefined();
			expect(results[0].size).toBeUndefined();
		});

		it('throws DriveRateLimitError on 429', async () => {
			mockDrive.files.list.mockRejectedValue({
				response: { status: 429, headers: { 'retry-after': '5' } },
				message: 'Rate limit exceeded',
			});

			const generator = client.discoverFiles({ driveId: 'drive-123' });
			await expect(generator.next()).rejects.toThrow(DriveRateLimitError);
		});
	});
});

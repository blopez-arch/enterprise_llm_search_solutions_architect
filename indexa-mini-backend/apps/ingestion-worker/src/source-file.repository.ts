import { Injectable } from '@nestjs/common';
import { DatabaseService, DiscoveryStatus } from '@indexa/database';
import type { DriveFileMetadata } from '@indexa/drive';
import type { UpsertOutcome } from './types.js';

@Injectable()
export class SourceFileRepository {
	constructor(private readonly db: DatabaseService) {}

	/**
	 * Upsert a SourceFile by driveFileId.
	 * Returns the outcome: created, updated, or unchanged.
	 */
	async upsert(
		file: DriveFileMetadata,
		sharedDriveId: string,
		tenantId: string,
	): Promise<UpsertOutcome> {
		const existing = await this.db.client.sourceFile.findUnique({
			where: { tenantId_driveFileId: { tenantId, driveFileId: file.id } },
			select: {
				sourceFileId: true,
				modifiedTime: true,
				md5Checksum: true,
				driveVersion: true,
			},
		});

		const data = {
			name: file.name,
			mimeType: file.mimeType,
			sizeBytes: file.size ? BigInt(file.size) : BigInt(0),
			modifiedTime: new Date(file.modifiedTime),
			webViewLink: file.webViewLink ?? null,
			md5Checksum: file.md5Checksum ?? null,
			driveVersion: file.version ?? null,
			path: file.path,
			isFolder: file.isFolder,
			discoveryStatus: DiscoveryStatus.discovered,
		};

		if (!existing) {
			await this.db.client.sourceFile.create({
				data: {
					tenantId,
					driveFileId: file.id,
					sharedDriveId,
					...data,
				},
			});
			return 'created';
		}

		// Change detection: modifiedTime OR md5Checksum OR driveVersion
		const hasChanged =
			existing.modifiedTime.getTime() !== new Date(file.modifiedTime).getTime() ||
			existing.md5Checksum !== (file.md5Checksum ?? null) ||
			existing.driveVersion !== (file.version ?? null);

		if (!hasChanged) {
			return 'unchanged';
		}

		await this.db.client.sourceFile.update({
			where: { tenantId_driveFileId: { tenantId, driveFileId: file.id } },
			data: {
				...data,
				discoveryStatus: DiscoveryStatus.updated,
			},
		});
		return 'updated';
	}
}

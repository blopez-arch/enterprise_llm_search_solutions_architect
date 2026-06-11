/**
 * Google Drive Discovery Client.
 * Lists shared drives and discovers files/folders recursively using Drive API v3.
 * Does NOT persist data — only returns metadata for consumers to process.
 */

import { type drive_v3 } from 'googleapis';
import type { IDriveDiscoveryClient } from './drive-client.interface.js';
import type {
	DriveFileMetadata,
	DriveInfo,
	DiscoverFilesOptions,
} from './types.js';
import { DRIVE_FOLDER_MIME_TYPE } from './types.js';
import { createDriveService } from './auth.js';
import { translateDriveError } from './errors.js';
import { withRetry, type RetryOptions } from './retry.js';

/** Fields requested from Drive API for file metadata. */
const FILE_FIELDS = [
	'id',
	'name',
	'mimeType',
	'parents',
	'webViewLink',
	'size',
	'modifiedTime',
	'md5Checksum',
	'version',
	'trashed',
].join(',');

const LIST_FIELDS = `nextPageToken, files(${FILE_FIELDS})`;

export interface DriveDiscoveryClientOptions {
	/** Custom Drive service (for testing/DI). */
	driveService?: drive_v3.Drive;
	/** Retry options for API calls. */
	retryOptions?: RetryOptions;
}

export class DriveDiscoveryClient implements IDriveDiscoveryClient {
	private readonly drive: drive_v3.Drive;
	private readonly retryOptions: RetryOptions;

	constructor(options?: DriveDiscoveryClientOptions) {
		this.drive = options?.driveService ?? createDriveService();
		this.retryOptions = options?.retryOptions ?? {};
	}

	async getSharedDrive(driveId: string): Promise<DriveInfo> {
		try {
			const response = await withRetry(
				() =>
					this.drive.drives.get({
						driveId,
						fields: 'id,name',
					}),
				this.retryOptions,
			);

			return {
				id: response.data.id!,
				name: response.data.name!,
			};
		} catch (error) {
			throw translateDriveError(error);
		}
	}

	async *discoverFiles(
		options: DiscoverFilesOptions,
	): AsyncGenerator<DriveFileMetadata[], void, undefined> {
		const {
			driveId,
			rootFolderId,
			pageSize = 100,
			includeTrashed = false,
		} = options;

		// Build folder tree first to construct paths
		const folderPaths = new Map<string, string>();

		// Phase 1: discover all folders to build path map
		const allFolders: DriveFileMetadata[] = [];
		for await (const batch of this.listFiles(driveId, {
			query: `mimeType = '${DRIVE_FOLDER_MIME_TYPE}'`,
			pageSize,
			includeTrashed,
		})) {
			allFolders.push(
				...batch.map((f) =>
					this.toMetadata(f, '' /* path set later */),
				),
			);
		}

		// Build path map from folder tree
		this.buildFolderPaths(allFolders, folderPaths, rootFolderId);

		// Yield folders with correct paths
		const foldersWithPaths = allFolders
			.filter(
				(f) =>
					!rootFolderId ||
					this.isDescendantOf(f, rootFolderId, allFolders),
			)
			.map((f) => ({
				...f,
				path: folderPaths.get(f.id) ?? `/${f.name}`,
			}));

		if (foldersWithPaths.length > 0) {
			yield foldersWithPaths;
		}

		// Phase 2: discover all files (non-folders)
		let query = `mimeType != '${DRIVE_FOLDER_MIME_TYPE}'`;
		if (options.mimeTypes && options.mimeTypes.length > 0) {
			const mimeFilter = options.mimeTypes
				.map((m) => `mimeType = '${m}'`)
				.join(' or ');
			query = `(${mimeFilter})`;
		}

		for await (const batch of this.listFiles(driveId, {
			query,
			pageSize,
			includeTrashed,
		})) {
			const files = batch
				.filter(
					(f) =>
						!rootFolderId ||
						this.isFileUnderFolder(f, rootFolderId, folderPaths),
				)
				.map((f) => {
					const parentId = f.parents?.[0];
					const parentPath = parentId
						? (folderPaths.get(parentId) ?? '')
						: '';
					const path = parentPath
						? `${parentPath}/${f.name}`
						: `/${f.name}`;
					return this.toMetadata(f, path);
				});

			if (files.length > 0) {
				yield files;
			}
		}
	}

	/**
	 * Lists files from a shared drive with pagination.
	 */
	private async *listFiles(
		driveId: string,
		options: { query: string; pageSize: number; includeTrashed: boolean },
	): AsyncGenerator<drive_v3.Schema$File[]> {
		let pageToken: string | undefined;

		do {
			try {
				const response = await withRetry(
					() =>
						this.drive.files.list({
							driveId,
							corpora: 'drive',
							includeItemsFromAllDrives: true,
							supportsAllDrives: true,
							q: options.includeTrashed
								? options.query
								: `${options.query} and trashed = false`,
							pageSize: Math.min(options.pageSize, 1000),
							pageToken: pageToken || undefined,
							fields: LIST_FIELDS,
						}),
					this.retryOptions,
				);

				const files = response.data.files ?? [];
				if (files.length > 0) {
					yield files;
				}

				pageToken = response.data.nextPageToken ?? undefined;
			} catch (error) {
				throw translateDriveError(error);
			}
		} while (pageToken);
	}

	/**
	 * Converts a Drive API file object to our domain type.
	 */
	private toMetadata(
		file: drive_v3.Schema$File | DriveFileMetadata,
		path: string,
	): DriveFileMetadata {
		if ('isFolder' in file) {
			// Already a DriveFileMetadata
			return { ...file, path } as DriveFileMetadata;
		}

		return {
			id: file.id!,
			name: file.name!,
			mimeType: file.mimeType!,
			parents: file.parents ?? [],
			webViewLink: file.webViewLink ?? undefined,
			size: file.size ?? undefined,
			modifiedTime: file.modifiedTime!,
			md5Checksum: file.md5Checksum ?? undefined,
			version: file.version ?? undefined,
			path,
			isFolder: file.mimeType === DRIVE_FOLDER_MIME_TYPE,
		};
	}

	/**
	 * Builds a folder ID → path map from the flat folder list.
	 */
	private buildFolderPaths(
		folders: DriveFileMetadata[],
		paths: Map<string, string>,
		rootFolderId?: string,
	): void {
		const folderMap = new Map(folders.map((f) => [f.id, f]));

		const getPath = (folderId: string): string => {
			if (paths.has(folderId)) return paths.get(folderId)!;

			const folder = folderMap.get(folderId);
			if (!folder) return '';

			const parentId = folder.parents[0];
			if (!parentId || parentId === rootFolderId) {
				const p = `/${folder.name}`;
				paths.set(folderId, p);
				return p;
			}

			const parentPath = getPath(parentId);
			const p = parentPath
				? `${parentPath}/${folder.name}`
				: `/${folder.name}`;
			paths.set(folderId, p);
			return p;
		};

		for (const folder of folders) {
			getPath(folder.id);
		}
	}

	/**
	 * Checks if a folder is a descendant of the given root folder.
	 */
	private isDescendantOf(
		folder: DriveFileMetadata,
		rootFolderId: string,
		allFolders: DriveFileMetadata[],
	): boolean {
		const folderMap = new Map(allFolders.map((f) => [f.id, f]));
		let current: DriveFileMetadata | undefined = folder;

		while (current) {
			if (current.id === rootFolderId) return true;
			const parentId = current.parents[0];
			if (!parentId) return false;
			if (parentId === rootFolderId) return true;
			current = folderMap.get(parentId);
		}
		return false;
	}

	/**
	 * Checks if a file is under the given root folder (via its parent path).
	 */
	private isFileUnderFolder(
		file: drive_v3.Schema$File,
		rootFolderId: string,
		folderPaths: Map<string, string>,
	): boolean {
		const parentId = file.parents?.[0];
		if (!parentId) return false;
		if (parentId === rootFolderId) return true;
		return folderPaths.has(parentId);
	}
}

/**
 * Drive discovery types.
 * Defines metadata structures for files/folders discovered from Google Drive.
 */

/** Metadata for a single file or folder in Google Drive. */
export interface DriveFileMetadata {
	/** Google Drive file/folder ID. */
	readonly id: string;
	/** File or folder name. */
	readonly name: string;
	/** MIME type (e.g. application/pdf, application/vnd.google-apps.folder). */
	readonly mimeType: string;
	/** Parent folder IDs. */
	readonly parents: string[];
	/** Web view link to open in browser. */
	readonly webViewLink?: string;
	/** File size in bytes (string from API, absent for Google Docs native types). */
	readonly size?: string;
	/** Last modified time as ISO 8601 string. */
	readonly modifiedTime: string;
	/** MD5 checksum (absent for Google Docs native types). */
	readonly md5Checksum?: string;
	/** Drive version string for change detection. */
	readonly version?: string;
	/** Constructed logical path within the Shared Drive. */
	readonly path: string;
	/** Whether this entry is a folder. */
	readonly isFolder: boolean;
}

/** Info about a Shared Drive. */
export interface DriveInfo {
	/** Shared Drive ID. */
	readonly id: string;
	/** Shared Drive name. */
	readonly name: string;
}

/** Options for discovering files in a Shared Drive. */
export interface DiscoverFilesOptions {
	/** The Shared Drive ID to scan. */
	readonly driveId: string;
	/** Optional: restrict to a specific folder ID as root. */
	readonly rootFolderId?: string;
	/** Page size for API calls (default 100, max 1000). */
	readonly pageSize?: number;
	/** Optional: filter by MIME types (include only these). */
	readonly mimeTypes?: string[];
	/** Whether to include trashed files (default false). */
	readonly includeTrashed?: boolean;
}

/** MIME type constant for Google Drive folders. */
export const DRIVE_FOLDER_MIME_TYPE =
	'application/vnd.google-apps.folder' as const;

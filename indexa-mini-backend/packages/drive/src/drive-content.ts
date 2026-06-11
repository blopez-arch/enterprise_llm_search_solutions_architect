/**
 * Drive Content Provider.
 * Fetches file content and exports Google Workspace files via Drive API v3.
 * Implements the ContentProvider interface from @indexa/ai.
 */

import { type drive_v3 } from 'googleapis';
import { createDriveService } from './auth.js';
import { translateDriveError } from './errors.js';
import { withRetry, type RetryOptions } from './retry.js';

/** Configuration for the DriveContentProvider. */
export interface DriveContentProviderOptions {
	/** Custom Drive service (for testing/DI). */
	driveService?: drive_v3.Drive;
	/** Retry options for API calls. */
	retryOptions?: RetryOptions;
}

/** Export MIME type mappings for Google Workspace native types. */
const WORKSPACE_EXPORT_TYPES: Record<string, string> = {
	'application/vnd.google-apps.document': 'text/plain',
	'application/vnd.google-apps.spreadsheet': 'text/csv',
	'application/vnd.google-apps.presentation': 'text/plain',
	'application/vnd.google-apps.drawing': 'application/pdf',
};

/**
 * Provides file content from Google Drive.
 * Handles both regular file downloads and Google Workspace exports.
 */
export class DriveContentProvider {
	private readonly drive: drive_v3.Drive;
	private readonly retryOptions: RetryOptions;

	constructor(options?: DriveContentProviderOptions) {
		this.drive = options?.driveService ?? createDriveService();
		this.retryOptions = options?.retryOptions ?? {};
	}

	/**
	 * Fetch file content as Buffer (for non-Workspace files).
	 * Returns null if the file cannot be fetched.
	 */
	async fetchContent(
		driveFileId: string,
		_mimeType: string,
	): Promise<Buffer | null> {
		try {
			const response = await withRetry(
				() =>
					this.drive.files.get(
						{
							fileId: driveFileId,
							alt: 'media',
							supportsAllDrives: true,
						},
						{ responseType: 'arraybuffer' },
					),
				this.retryOptions,
			);

			const data = response.data;
			if (!data) return null;

			return Buffer.from(data as ArrayBuffer);
		} catch (error) {
			throw translateDriveError(error);
		}
	}

	/**
	 * Export a Google Workspace file as text.
	 * Uses the specified exportMimeType (e.g. text/plain, text/csv).
	 * Returns null if export fails or returns empty.
	 */
	async exportAsText(
		driveFileId: string,
		exportMimeType: string,
	): Promise<string | null> {
		try {
			const response = await withRetry(
				() =>
					this.drive.files.export(
						{ fileId: driveFileId, mimeType: exportMimeType },
						{ responseType: 'text' },
					),
				this.retryOptions,
			);

			const text = response.data as string;
			return text && text.length > 0 ? text : null;
		} catch (error) {
			throw translateDriveError(error);
		}
	}

	/**
	 * Get the default export MIME type for a Google Workspace file.
	 * Returns undefined if the mimeType is not a Workspace native type.
	 */
	static getWorkspaceExportType(mimeType: string): string | undefined {
		return WORKSPACE_EXPORT_TYPES[mimeType];
	}

	/**
	 * Check if a MIME type is a Google Workspace native type (requires export, not download).
	 */
	static isWorkspaceType(mimeType: string): boolean {
		return mimeType.startsWith('application/vnd.google-apps.');
	}
}

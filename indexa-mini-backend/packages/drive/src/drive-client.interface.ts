/**
 * Drive discovery client interface.
 */

import type {
	DriveFileMetadata,
	DriveInfo,
	DiscoverFilesOptions,
} from './types.js';

/**
 * Interface for a Drive discovery client.
 * Implementations list shared drives and discover files/folders recursively.
 */
export interface IDriveDiscoveryClient {
	/**
	 * Gets information about a Shared Drive by its ID.
	 * @throws DriveNotFoundError if drive doesn't exist
	 * @throws DriveAuthError if insufficient permissions
	 */
	getSharedDrive(driveId: string): Promise<DriveInfo>;

	/**
	 * Discovers all files and folders in a Shared Drive.
	 * Yields batches of file metadata for efficient processing.
	 * Handles pagination internally.
	 *
	 * @param options Discovery options including driveId and filters
	 * @yields Batches of DriveFileMetadata (one batch per API page)
	 */
	discoverFiles(
		options: DiscoverFilesOptions,
	): AsyncGenerator<DriveFileMetadata[], void, undefined>;
}

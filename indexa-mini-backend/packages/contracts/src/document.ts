import type { DocumentId } from './ids.js';
import type { ISODateTime, Timestamps } from './timestamps.js';
import type { DocumentProcessingStatus } from './status.js';
import type { DocumentMetadata } from './metadata.js';
import type { DocumentAccessPolicy } from './access.js';

// ─── DocumentSource ────────────────────────────────────────────────────────────
/**
 * Technical reference to the original file in Google Drive.
 * Separates origin metadata from the logical document to allow
 * change detection, invalidation, and source traceability without
 * storing the file itself or any credentials.
 */
export interface DocumentSource {
	/** Google Drive file ID — the unique key for the origin. */
	readonly driveFileId: string;
	/** Direct link to view the file in Google Drive. */
	readonly webViewLink: string;
	/** MIME type reported by Drive (e.g. application/pdf). */
	readonly mimeType: string;
	/** Full path in the shared drive folder structure. */
	readonly drivePath: string;
	/** File name as stored in Drive. */
	readonly fileName: string;
	/** File size in bytes. */
	readonly sizeBytes: number;
	/** MD5 or SHA-256 checksum for change detection. */
	readonly checksum: string;
	/** Algorithm used for checksum. */
	readonly checksumAlgorithm: 'md5' | 'sha256';
	/** Last modification timestamp reported by Drive. */
	readonly driveModifiedTime: ISODateTime;
}

// ─── DocumentVersionRef ────────────────────────────────────────────────────────
/**
 * Lightweight reference to a historical version of a document.
 * Allows tracking re-ingestions and detecting when a document was reprocessed.
 */
export interface DocumentVersionRef {
	/** Monotonically increasing version number for this document. */
	readonly version: number;
	/** Checksum at the time this version was ingested. */
	readonly checksum: string;
	/** When this version was processed. */
	readonly processedAt: ISODateTime;
	/** Pipeline status at the time this version snapshot was taken. */
	readonly status: DocumentProcessingStatus;
}

// ─── DocumentRecord ────────────────────────────────────────────────────────────
/**
 * The logical document — the unit Indexa Mini tracks through the full pipeline.
 * Serves as the anchor for chunks, metadata, access policies, and search results.
 */
export interface DocumentRecord extends Timestamps {
	/** Unique document identifier (branded). */
	readonly id: DocumentId;
	/** Technical reference to the source file in Drive. */
	readonly source: DocumentSource;
	/** Current pipeline processing status. */
	readonly processingStatus: DocumentProcessingStatus;
	/** Structured fiscal-accounting metadata for filtering and scoring. */
	readonly metadata: DocumentMetadata;
	/** Access control policy for this document. */
	readonly accessPolicy: DocumentAccessPolicy;
	/** Number of chunks generated from this document. */
	readonly chunkCount: number;
	/** Version history references (most recent first). */
	readonly versions: readonly DocumentVersionRef[];
	/** Current version number. */
	readonly currentVersion: number;
	/** Optional human-readable notes about processing issues. */
	readonly processingNotes?: string;
	/** When the last successful full pipeline run completed. */
	readonly lastIndexedAt?: ISODateTime;
}

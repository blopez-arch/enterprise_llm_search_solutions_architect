/**
 * Internal types for the ingestion worker.
 */

/** Result of upserting a single file. */
export type UpsertOutcome = 'created' | 'updated' | 'unchanged';

/** Counters tracked during an ingestion run. */
export interface IngestionCounters {
	discovered: number;
	created: number;
	updated: number;
	unchanged: number;
	failed: number;
}

/** Configuration for the ingestion worker. */
export interface IngestionWorkerConfig {
	/** Google Shared Drive ID to scan. */
	driveId: string;
	/** Internal SharedDrive UUID (from DB). */
	sharedDriveId: string;
	/** Tenant UUID. */
	tenantId: string;
	/** Page size for Drive API calls. */
	pageSize?: number;
}

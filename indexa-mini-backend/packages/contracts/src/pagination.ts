/**
 * Pagination contracts for consistent API pagination across all endpoints.
 */

/** Client-provided pagination parameters. */
export interface PaginationRequest {
	/** Page number (1-based). */
	readonly page: number;
	/** Items per page. */
	readonly pageSize: number;
}

/** Paginated API response envelope. */
export interface PaginatedResponse<T> {
	/** Items for the current page. */
	readonly items: readonly T[];
	/** Total number of items across all pages. */
	readonly totalItems: number;
	/** Current page number (1-based). */
	readonly page: number;
	/** Items per page. */
	readonly pageSize: number;
	/** Total number of pages. */
	readonly totalPages: number;
	/** Whether there is a next page. */
	readonly hasNextPage: boolean;
	/** Whether there is a previous page. */
	readonly hasPreviousPage: boolean;
}

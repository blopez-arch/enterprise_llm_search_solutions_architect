/**
 * Branded ID types for type-safe identifiers across the Indexa Mini pipeline.
 *
 * Using branded types (opaque types) prevents accidentally passing a UserId
 * where a DocumentId is expected, even though both are strings at runtime.
 */

declare const __brand: unique symbol;

type Brand<T, B extends string> = T & { readonly [__brand]: B };

/** Distributed tracing identifier for end-to-end request tracking. */
export type TraceId = Brand<string, 'TraceId'>;

/** Correlation identifier linking related operations across services. */
export type CorrelationId = Brand<string, 'CorrelationId'>;

/** Multi-tenant organization identifier. */
export type TenantId = Brand<string, 'TenantId'>;

/** Authenticated user identifier. */
export type UserId = Brand<string, 'UserId'>;

/** Unique identifier for a source document in the system. */
export type DocumentId = Brand<string, 'DocumentId'>;

/** Unique identifier for a text chunk derived from a document. */
export type ChunkId = Brand<string, 'ChunkId'>;

/** Unique identifier for a pipeline job execution run. */
export type JobRunId = Brand<string, 'JobRunId'>;

/** Unique identifier for a vector index entry in the search index. */
export type VectorIndexEntryId = Brand<string, 'VectorIndexEntryId'>;

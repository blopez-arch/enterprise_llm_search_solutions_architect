import type { ChunkId, DocumentId } from './ids.js';
import type { ISODateTime, Timestamps } from './timestamps.js';

// ─── ChunkLocation ─────────────────────────────────────────────────────────────
/**
 * Where in the original document this chunk was extracted from.
 * Enables highlighting and source attribution in search results.
 */
export interface ChunkLocation {
	/** Page number (1-based) if applicable (PDF, DOCX). */
	readonly page?: number;
	/** Section or heading title if detected. */
	readonly section?: string;
	/** Character offset from start of extracted text. */
	readonly startOffset: number;
	/** Character offset end. */
	readonly endOffset: number;
}

// ─── ChunkEmbeddingRef ─────────────────────────────────────────────────────────
/**
 * Reference to the vector embedding for this chunk.
 * Does NOT store the actual vector — only metadata for retrieval/reindexing.
 */
export interface ChunkEmbeddingRef {
	/** Model used to generate the embedding. */
	readonly model: string;
	/** Dimensionality of the embedding vector. */
	readonly dimensions: number;
	/** When the embedding was generated. */
	readonly generatedAt: ISODateTime;
	/** Whether this embedding is current or needs regeneration. */
	readonly isStale: boolean;
}

// ─── ChunkMetadata ─────────────────────────────────────────────────────────────
/**
 * Metadata associated with a chunk for filtering and scoring.
 * Inherits document-level metadata context but may carry chunk-specific signals.
 */
export interface ChunkMetadata {
	/** Language detected in the chunk content. */
	readonly language?: string;
	/** Relevance weight (0-1) if pre-scored during chunking. */
	readonly relevanceWeight?: number;
	/** Key terms extracted from this chunk for sparse retrieval boost. */
	readonly keyTerms?: readonly string[];
}

// ─── ChunkRecord ───────────────────────────────────────────────────────────────
/**
 * A single chunk — the unit of semantic search.
 * Each chunk is traceable back to its parent document and source file.
 */
export interface ChunkRecord extends Timestamps {
	/** Unique chunk identifier (branded). */
	readonly id: ChunkId;
	/** Parent document this chunk belongs to. */
	readonly documentId: DocumentId;
	/** Zero-based index within the document's chunk sequence. */
	readonly chunkIndex: number;
	/** The actual text content of this chunk. */
	readonly content: string;
	/** SHA-256 hash of content for deduplication and change detection. */
	readonly contentHash: string;
	/** Location within the original document. */
	readonly location: ChunkLocation;
	/** Chunk-specific metadata for filtering/scoring. */
	readonly metadata: ChunkMetadata;
	/** Embedding reference (null if not yet embedded). */
	readonly embeddingRef: ChunkEmbeddingRef | null;
	/** Token count for the content (model-specific). */
	readonly tokenCount: number;
}

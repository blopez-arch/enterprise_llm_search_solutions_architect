-- AlterEnum: Add 'stale' to VectorIndexEntryStatus
ALTER TYPE "VectorIndexEntryStatus" ADD VALUE 'stale';

-- AlterTable: Add sync/tracking fields to vector_index_entries
ALTER TABLE "vector_index_entries" ADD COLUMN "content_hash" TEXT;
ALTER TABLE "vector_index_entries" ADD COLUMN "drive_file_id" TEXT;
ALTER TABLE "vector_index_entries" ADD COLUMN "stale_at" TIMESTAMP(3);
ALTER TABLE "vector_index_entries" ADD COLUMN "last_synced_at" TIMESTAMP(3);
ALTER TABLE "vector_index_entries" ADD COLUMN "last_error_code" TEXT;
ALTER TABLE "vector_index_entries" ADD COLUMN "last_error_message" TEXT;
ALTER TABLE "vector_index_entries" ADD COLUMN "attempt_count" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "vector_index_entries" ADD COLUMN "latency_ms" INTEGER;

-- CreateIndex
CREATE INDEX "vector_index_entries_chunk_id_status_idx" ON "vector_index_entries"("chunk_id", "status");
CREATE INDEX "vector_index_entries_document_id_status_idx" ON "vector_index_entries"("document_id", "status");
CREATE INDEX "vector_index_entries_content_hash_idx" ON "vector_index_entries"("content_hash");

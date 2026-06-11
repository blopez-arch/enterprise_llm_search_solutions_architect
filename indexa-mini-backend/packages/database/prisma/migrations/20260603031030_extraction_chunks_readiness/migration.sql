-- AlterTable
ALTER TABLE "extraction_runs" ADD COLUMN     "section_count" INTEGER,
ADD COLUMN     "table_count" INTEGER;

-- AlterTable
ALTER TABLE "semantic_chunks" ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "ready_for_embedding" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "extraction_runs_document_version_id_status_idx" ON "extraction_runs"("document_version_id", "status");

-- CreateIndex
CREATE INDEX "semantic_chunks_document_id_status_idx" ON "semantic_chunks"("document_id", "status");

-- CreateIndex
CREATE INDEX "semantic_chunks_content_hash_idx" ON "semantic_chunks"("content_hash");

-- CreateIndex
CREATE INDEX "semantic_chunks_document_id_ordinal_idx" ON "semantic_chunks"("document_id", "ordinal");

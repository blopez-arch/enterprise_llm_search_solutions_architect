-- PostgreSQL full-text search over persisted semantic chunks.
CREATE INDEX "semantic_chunks_text_fts_spanish_idx"
	ON "semantic_chunks"
	USING GIN (to_tsvector('spanish', coalesce("text", '')));

-- Exact metadata filters used by lexical and hybrid search.
CREATE INDEX "documents_client_id_current_status_is_searchable_idx"
	ON "documents"("client_id", "current_status", "is_searchable");

CREATE INDEX "documents_fiscal_period_id_current_status_is_searchable_idx"
	ON "documents"("fiscal_period_id", "current_status", "is_searchable");

CREATE INDEX "documents_document_category_id_current_status_is_searchable_idx"
	ON "documents"("document_category_id", "current_status", "is_searchable");

CREATE INDEX "source_files_shared_drive_id_folder_id_idx"
	ON "source_files"("shared_drive_id", "folder_id");

CREATE INDEX "source_files_mime_type_modified_time_idx"
	ON "source_files"("mime_type", "modified_time");

CREATE INDEX "source_files_path_text_pattern_idx"
	ON "source_files"("path" text_pattern_ops);

CREATE INDEX "clients_rfc_idx"
	ON "clients"("rfc");

CREATE INDEX "fiscal_periods_fiscal_year_fiscal_month_idx"
	ON "fiscal_periods"("fiscal_year", "fiscal_month");

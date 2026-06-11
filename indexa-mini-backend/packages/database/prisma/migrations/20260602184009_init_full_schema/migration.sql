-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- CreateEnum
CREATE TYPE "TenantStatus" AS ENUM ('active', 'suspended', 'offboarding');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('active', 'inactive', 'suspended');

-- CreateEnum
CREATE TYPE "UserType" AS ENUM ('human', 'service');

-- CreateEnum
CREATE TYPE "AuthSessionStatus" AS ENUM ('active', 'expired', 'revoked');

-- CreateEnum
CREATE TYPE "PrincipalType" AS ENUM ('user', 'group', 'service');

-- CreateEnum
CREATE TYPE "PolicyEffect" AS ENUM ('allow', 'deny');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('discovered', 'processing', 'ready', 'error', 'archived');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('pending', 'running', 'completed', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "IntegrationCode" AS ENUM ('google_drive', 'document_ai', 'vertex_ai', 'cloud_storage', 'pubsub', 'bigquery');

-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('low', 'medium', 'high', 'critical');

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('low', 'medium', 'high', 'critical');

-- CreateEnum
CREATE TYPE "ChunkStatus" AS ENUM ('active', 'stale', 'deleted');

-- CreateEnum
CREATE TYPE "CacheStatus" AS ENUM ('valid', 'stale', 'invalidated');

-- CreateEnum
CREATE TYPE "VectorIndexEntryStatus" AS ENUM ('indexed', 'pending', 'removed', 'failed');

-- CreateEnum
CREATE TYPE "DeadLetterNextAction" AS ENUM ('retry', 'manual_review', 'discard', 'escalate');

-- CreateTable
CREATE TABLE "tenants" (
    "tenant_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'America/Mexico_City',
    "default_classification" TEXT,
    "status" "TenantStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("tenant_id")
);

-- CreateTable
CREATE TABLE "users" (
    "user_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "user_type" "UserType" NOT NULL DEFAULT 'human',
    "status" "UserStatus" NOT NULL DEFAULT 'active',
    "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "google_identities" (
    "google_identity_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "google_subject" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "hosted_domain" TEXT,
    "display_name" TEXT,
    "avatar_url" TEXT,
    "first_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "google_identities_pkey" PRIMARY KEY ("google_identity_id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "auth_session_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "google_identity_id" UUID,
    "session_hash" TEXT NOT NULL,
    "provider_session_hash" TEXT,
    "ip_hash" TEXT,
    "user_agent_hash" TEXT,
    "status" "AuthSessionStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL,
    "expires_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("auth_session_id")
);

-- CreateTable
CREATE TABLE "access_groups" (
    "access_group_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "provider_group_id" TEXT,
    "email" TEXT,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "group_type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_synced_at" TIMESTAMP(3),

    CONSTRAINT "access_groups_pkey" PRIMARY KEY ("access_group_id")
);

-- CreateTable
CREATE TABLE "principals" (
    "principal_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "principal_type" "PrincipalType" NOT NULL,
    "user_id" UUID,
    "access_group_id" UUID,
    "display_name" TEXT NOT NULL,
    "external_ref" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "principals_pkey" PRIMARY KEY ("principal_id")
);

-- CreateTable
CREATE TABLE "group_memberships" (
    "membership_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "access_group_id" UUID NOT NULL,
    "member_principal_id" UUID NOT NULL,
    "role_in_group" TEXT,
    "valid_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_to" TIMESTAMP(3),
    "synced_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "group_memberships_pkey" PRIMARY KEY ("membership_id")
);

-- CreateTable
CREATE TABLE "roles" (
    "role_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "default_scope" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "roles_pkey" PRIMARY KEY ("role_id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "permission_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "description" TEXT,
    "severity" "RiskLevel",
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("permission_id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_role_assignments" (
    "assignment_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "principal_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "scope_type" TEXT,
    "scope_id" UUID,
    "valid_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_to" TIMESTAMP(3),
    "assigned_by_user_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "user_role_assignments_pkey" PRIMARY KEY ("assignment_id")
);

-- CreateTable
CREATE TABLE "access_policies" (
    "policy_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "resource_type" TEXT NOT NULL,
    "resource_id" UUID,
    "principal_id" UUID NOT NULL,
    "effect" "PolicyEffect" NOT NULL,
    "permissions_json" JSONB,
    "conditions_json" JSONB,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "access_policies_pkey" PRIMARY KEY ("policy_id")
);

-- CreateTable
CREATE TABLE "document_access_grants" (
    "document_access_grant_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_id" UUID NOT NULL,
    "principal_id" UUID NOT NULL,
    "access_level" TEXT NOT NULL,
    "source_permission_ref" TEXT,
    "inherited_from_folder_id" UUID,
    "snapshot_at" TIMESTAMP(3),
    "valid_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_to" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "document_access_grants_pkey" PRIMARY KEY ("document_access_grant_id")
);

-- CreateTable
CREATE TABLE "raci_responsibilities" (
    "raci_responsibility_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "process_key" TEXT NOT NULL,
    "principal_id" UUID NOT NULL,
    "raci_role" TEXT NOT NULL,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "raci_responsibilities_pkey" PRIMARY KEY ("raci_responsibility_id")
);

-- CreateTable
CREATE TABLE "retention_policies" (
    "retention_policy_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "retention_months" INTEGER NOT NULL,
    "disposition" TEXT NOT NULL,
    "legal_hold" BOOLEAN NOT NULL DEFAULT false,
    "owner_group_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "retention_policies_pkey" PRIMARY KEY ("retention_policy_id")
);

-- CreateTable
CREATE TABLE "shared_drives" (
    "shared_drive_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "drive_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "classification" TEXT,
    "purpose" TEXT,
    "owner_group_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_scan_at" TIMESTAMP(3),

    CONSTRAINT "shared_drives_pkey" PRIMARY KEY ("shared_drive_id")
);

-- CreateTable
CREATE TABLE "drive_folders" (
    "folder_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "shared_drive_id" UUID NOT NULL,
    "drive_folder_id" TEXT NOT NULL,
    "parent_folder_id" UUID,
    "name" TEXT NOT NULL,
    "path" TEXT,
    "classification" TEXT,
    "is_inbox" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'active',
    "discovered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "drive_folders_pkey" PRIMARY KEY ("folder_id")
);

-- CreateTable
CREATE TABLE "folder_rules" (
    "folder_rule_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "scope_folder_id" UUID,
    "path_pattern" TEXT,
    "default_document_category_id" UUID,
    "client_derivation_rule" TEXT,
    "retention_policy_id" UUID,
    "required_group_keys" JSONB,
    "classification_sla_hours" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "folder_rules_pkey" PRIMARY KEY ("folder_rule_id")
);

-- CreateTable
CREATE TABLE "clients" (
    "client_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "rfc" TEXT NOT NULL,
    "short_name" TEXT NOT NULL,
    "legal_name" TEXT,
    "client_status" TEXT NOT NULL DEFAULT 'active',
    "root_folder_id" UUID,
    "metadata_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("client_id")
);

-- CreateTable
CREATE TABLE "fiscal_periods" (
    "fiscal_period_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "fiscal_year" INTEGER NOT NULL,
    "fiscal_month" INTEGER NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "notes" TEXT,

    CONSTRAINT "fiscal_periods_pkey" PRIMARY KEY ("fiscal_period_id")
);

-- CreateTable
CREATE TABLE "document_categories" (
    "document_category_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT,
    "default_retention_policy_id" UUID,
    "required_metadata_json" JSONB,
    "default_sensitivity" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "document_categories_pkey" PRIMARY KEY ("document_category_id")
);

-- CreateTable
CREATE TABLE "supported_file_type_rules" (
    "supported_file_type_rule_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "mime_type" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "max_size_bytes" BIGINT,
    "requires_ocr_strategy" TEXT,
    "extractor_strategy" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "reason_unsupported" TEXT,

    CONSTRAINT "supported_file_type_rules_pkey" PRIMARY KEY ("supported_file_type_rule_id")
);

-- CreateTable
CREATE TABLE "source_files" (
    "source_file_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "drive_file_id" TEXT NOT NULL,
    "shared_drive_id" UUID NOT NULL,
    "folder_id" UUID,
    "name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" BIGINT NOT NULL,
    "modified_time" TIMESTAMP(3) NOT NULL,
    "web_view_link" TEXT,
    "trashed" BOOLEAN NOT NULL DEFAULT false,
    "discovered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "source_files_pkey" PRIMARY KEY ("source_file_id")
);

-- CreateTable
CREATE TABLE "documents" (
    "document_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "source_file_id" UUID NOT NULL,
    "client_id" UUID,
    "document_category_id" UUID,
    "fiscal_period_id" UUID,
    "title" TEXT NOT NULL,
    "current_status" "DocumentStatus" NOT NULL DEFAULT 'discovered',
    "is_searchable" BOOLEAN NOT NULL DEFAULT false,
    "current_version_id" UUID,
    "sensitivity" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("document_id")
);

-- CreateTable
CREATE TABLE "document_versions" (
    "document_version_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_id" UUID NOT NULL,
    "drive_revision_id" TEXT,
    "modified_time" TIMESTAMP(3) NOT NULL,
    "file_size_bytes" BIGINT,
    "version_number" INTEGER NOT NULL,
    "invalidation_reason" TEXT,
    "is_current" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_versions_pkey" PRIMARY KEY ("document_version_id")
);

-- CreateTable
CREATE TABLE "document_metadata" (
    "metadata_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value_text" TEXT,
    "value_number" DECIMAL(65,30),
    "value_date" DATE,
    "value_json" JSONB,
    "source" TEXT,
    "confidence" DECIMAL(5,4),
    "is_filterable" BOOLEAN NOT NULL DEFAULT false,
    "is_sensitive" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_metadata_pkey" PRIMARY KEY ("metadata_id")
);

-- CreateTable
CREATE TABLE "processing_decisions" (
    "processing_decision_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_version_id" UUID NOT NULL,
    "supported_file_type_rule_id" UUID,
    "decision" TEXT NOT NULL,
    "reason_code" TEXT,
    "requires_ocr" BOOLEAN NOT NULL DEFAULT false,
    "requires_layout" BOOLEAN NOT NULL DEFAULT false,
    "decided_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "processing_decisions_pkey" PRIMARY KEY ("processing_decision_id")
);

-- CreateTable
CREATE TABLE "pipeline_stages" (
    "pipeline_stage_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "stage_order" INTEGER NOT NULL,
    "description" TEXT,
    "input_contract_ref" TEXT,
    "output_contract_ref" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "pipeline_stages_pkey" PRIMARY KEY ("pipeline_stage_id")
);

-- CreateTable
CREATE TABLE "retry_policies" (
    "retry_policy_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "error_type" TEXT NOT NULL,
    "max_attempts" INTEGER NOT NULL,
    "backoff_strategy" TEXT NOT NULL,
    "base_delay_seconds" INTEGER NOT NULL,
    "jitter_enabled" BOOLEAN NOT NULL DEFAULT true,
    "terminal_action" "DeadLetterNextAction" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "retry_policies_pkey" PRIMARY KEY ("retry_policy_id")
);

-- CreateTable
CREATE TABLE "pipeline_job_definitions" (
    "job_definition_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "stage_id" UUID NOT NULL,
    "job_name" TEXT NOT NULL,
    "trigger_type" TEXT NOT NULL,
    "container_image" TEXT,
    "max_concurrency" INTEGER NOT NULL DEFAULT 1,
    "retry_policy_id" UUID,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "pipeline_job_definitions_pkey" PRIMARY KEY ("job_definition_id")
);

-- CreateTable
CREATE TABLE "pipeline_job_runs" (
    "job_run_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "job_definition_id" UUID NOT NULL,
    "correlation_id" UUID,
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "items_total" INTEGER NOT NULL DEFAULT 0,
    "items_succeeded" INTEGER NOT NULL DEFAULT 0,
    "items_failed" INTEGER NOT NULL DEFAULT 0,
    "triggered_by_actor_type" TEXT,
    "triggered_by_user_id" UUID,
    "triggered_by_actor_ref" TEXT,

    CONSTRAINT "pipeline_job_runs_pkey" PRIMARY KEY ("job_run_id")
);

-- CreateTable
CREATE TABLE "job_attempts" (
    "job_attempt_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "job_run_id" UUID NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "attempt_number" INTEGER NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "integration" "IntegrationCode",
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "next_retry_at" TIMESTAMP(3),
    "safe_error_message" TEXT,

    CONSTRAINT "job_attempts_pkey" PRIMARY KEY ("job_attempt_id")
);

-- CreateTable
CREATE TABLE "pipeline_state_transitions" (
    "state_transition_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "from_state" TEXT,
    "to_state" TEXT NOT NULL,
    "reason" TEXT,
    "job_run_id" UUID,
    "correlation_id" UUID,
    "actor_type" TEXT,
    "actor_user_id" UUID,
    "actor_ref" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pipeline_state_transitions_pkey" PRIMARY KEY ("state_transition_id")
);

-- CreateTable
CREATE TABLE "invalidation_events" (
    "invalidation_event_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "detected_by_job_run_id" UUID,
    "source_hash_before" TEXT,
    "source_hash_after" TEXT,
    "target_stage" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invalidation_events_pkey" PRIMARY KEY ("invalidation_event_id")
);

-- CreateTable
CREATE TABLE "extraction_runs" (
    "extraction_run_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_version_id" UUID NOT NULL,
    "job_run_id" UUID,
    "extractor_name" TEXT NOT NULL,
    "extractor_version" TEXT,
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "raw_text_chars" INTEGER,
    "page_count" INTEGER,
    "warnings_json" JSONB,

    CONSTRAINT "extraction_runs_pkey" PRIMARY KEY ("extraction_run_id")
);

-- CreateTable
CREATE TABLE "extracted_contents" (
    "extracted_content_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "extraction_run_id" UUID NOT NULL,
    "document_version_id" UUID NOT NULL,
    "content_type" TEXT NOT NULL,
    "raw_text_ref" TEXT,
    "raw_text_hash" TEXT,
    "language" TEXT,
    "char_count" INTEGER,
    "storage_location" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "extracted_contents_pkey" PRIMARY KEY ("extracted_content_id")
);

-- CreateTable
CREATE TABLE "document_pages" (
    "document_page_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_version_id" UUID NOT NULL,
    "page_number" INTEGER NOT NULL,
    "width" DECIMAL(10,2),
    "height" DECIMAL(10,2),
    "text_chars" INTEGER,
    "ocr_confidence" DECIMAL(5,4),
    "has_tables" BOOLEAN NOT NULL DEFAULT false,
    "has_images" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "document_pages_pkey" PRIMARY KEY ("document_page_id")
);

-- CreateTable
CREATE TABLE "ocr_layout_runs" (
    "ocr_run_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "extraction_run_id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "processor_ref" TEXT,
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "avg_confidence" DECIMAL(5,4),
    "pages_processed" INTEGER,
    "cost_estimate" DECIMAL(10,6),
    "result_ref" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ocr_layout_runs_pkey" PRIMARY KEY ("ocr_run_id")
);

-- CreateTable
CREATE TABLE "layout_blocks" (
    "layout_block_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ocr_run_id" UUID NOT NULL,
    "document_page_id" UUID NOT NULL,
    "block_type" TEXT NOT NULL,
    "text" TEXT,
    "bbox_json" JSONB,
    "confidence" DECIMAL(5,4),
    "reading_order" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "layout_blocks_pkey" PRIMARY KEY ("layout_block_id")
);

-- CreateTable
CREATE TABLE "extracted_tables" (
    "extracted_table_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_page_id" UUID NOT NULL,
    "ocr_run_id" UUID,
    "title" TEXT,
    "bbox_json" JSONB,
    "row_count" INTEGER,
    "column_count" INTEGER,
    "data_json" JSONB,
    "confidence" DECIMAL(5,4),
    "source" TEXT,

    CONSTRAINT "extracted_tables_pkey" PRIMARY KEY ("extracted_table_id")
);

-- CreateTable
CREATE TABLE "image_assets" (
    "image_asset_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_page_id" UUID,
    "source_file_id" UUID,
    "bbox_json" JSONB,
    "image_ref" TEXT,
    "caption_text" TEXT,
    "hash" TEXT,
    "width_px" INTEGER,
    "height_px" INTEGER,
    "extraction_source" TEXT,

    CONSTRAINT "image_assets_pkey" PRIMARY KEY ("image_asset_id")
);

-- CreateTable
CREATE TABLE "normalization_runs" (
    "normalization_run_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_version_id" UUID NOT NULL,
    "extraction_run_id" UUID,
    "rules_version" TEXT,
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "input_hash" TEXT,
    "output_hash" TEXT,
    "chars_before" INTEGER,
    "chars_after" INTEGER,
    "warnings_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "normalization_runs_pkey" PRIMARY KEY ("normalization_run_id")
);

-- CreateTable
CREATE TABLE "normalized_texts" (
    "normalized_text_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "normalization_run_id" UUID NOT NULL,
    "document_version_id" UUID NOT NULL,
    "text_ref" TEXT,
    "content_hash" TEXT,
    "language" TEXT,
    "char_count" INTEGER,
    "storage_location" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "normalized_texts_pkey" PRIMARY KEY ("normalized_text_id")
);

-- CreateTable
CREATE TABLE "chunking_rule_versions" (
    "chunking_rule_version_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "chunk_size_target" INTEGER NOT NULL,
    "overlap_target" INTEGER NOT NULL,
    "strategy" TEXT NOT NULL,
    "preserve_headings" BOOLEAN NOT NULL DEFAULT true,
    "preserve_tables" BOOLEAN NOT NULL DEFAULT true,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "chunking_rule_versions_pkey" PRIMARY KEY ("chunking_rule_version_id")
);

-- CreateTable
CREATE TABLE "semantic_chunks" (
    "chunk_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_id" UUID NOT NULL,
    "document_version_id" UUID NOT NULL,
    "normalized_text_id" UUID,
    "chunking_rule_version_id" UUID,
    "ordinal" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "content_hash" TEXT,
    "token_count" INTEGER,
    "start_offset" INTEGER,
    "end_offset" INTEGER,
    "page_start" INTEGER,
    "page_end" INTEGER,
    "heading" TEXT,
    "status" "ChunkStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "semantic_chunks_pkey" PRIMARY KEY ("chunk_id")
);

-- CreateTable
CREATE TABLE "chunk_asset_links" (
    "chunk_asset_link_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "chunk_id" UUID NOT NULL,
    "asset_type" TEXT NOT NULL,
    "asset_id" UUID NOT NULL,
    "relationship_type" TEXT NOT NULL,
    "page_number" INTEGER,
    "relevance_score" DECIMAL(5,4),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chunk_asset_links_pkey" PRIMARY KEY ("chunk_asset_link_id")
);

-- CreateTable
CREATE TABLE "embedding_models" (
    "embedding_model_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provider" TEXT NOT NULL,
    "model_name" TEXT NOT NULL,
    "dimension" INTEGER NOT NULL,
    "version" TEXT,
    "modality" TEXT,
    "token_limit" INTEGER,
    "cost_per_1k_tokens" DECIMAL(10,6),
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "embedding_models_pkey" PRIMARY KEY ("embedding_model_id")
);

-- CreateTable
CREATE TABLE "embedding_batch_runs" (
    "embedding_batch_run_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "job_run_id" UUID,
    "embedding_model_id" UUID NOT NULL,
    "batch_key" TEXT,
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "chunk_count" INTEGER NOT NULL DEFAULT 0,
    "token_count" INTEGER NOT NULL DEFAULT 0,
    "cost_estimate" DECIMAL(10,6),
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "embedding_batch_runs_pkey" PRIMARY KEY ("embedding_batch_run_id")
);

-- CreateTable
CREATE TABLE "embedding_cache_entries" (
    "embedding_cache_entry_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "cache_key" TEXT NOT NULL,
    "chunk_id" UUID NOT NULL,
    "embedding_model_id" UUID NOT NULL,
    "content_hash" TEXT NOT NULL,
    "rules_version" TEXT,
    "status" "CacheStatus" NOT NULL DEFAULT 'valid',
    "vector_hash" TEXT,
    "valid_until" TIMESTAMP(3),
    "invalidation_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "embedding_cache_entries_pkey" PRIMARY KEY ("embedding_cache_entry_id")
);

-- CreateTable
CREATE TABLE "chunk_embeddings" (
    "embedding_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "chunk_id" UUID NOT NULL,
    "embedding_model_id" UUID NOT NULL,
    "cache_entry_id" UUID,
    "embedding_batch_run_id" UUID,
    "dimension" INTEGER NOT NULL,
    "vector_storage_ref" TEXT,
    "token_count" INTEGER,
    "content_hash" TEXT,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ChunkStatus" NOT NULL DEFAULT 'active',

    CONSTRAINT "chunk_embeddings_pkey" PRIMARY KEY ("embedding_id")
);

-- CreateTable
CREATE TABLE "vector_indexes" (
    "vector_index_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provider" TEXT NOT NULL,
    "index_name" TEXT NOT NULL,
    "region" TEXT,
    "dimension" INTEGER NOT NULL,
    "distance_metric" TEXT NOT NULL,
    "metadata_schema_version" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vector_indexes_pkey" PRIMARY KEY ("vector_index_id")
);

-- CreateTable
CREATE TABLE "vector_index_entries" (
    "vector_index_entry_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "vector_index_id" UUID NOT NULL,
    "embedding_id" UUID NOT NULL,
    "chunk_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "external_vector_id" TEXT,
    "metadata_json" JSONB,
    "status" "VectorIndexEntryStatus" NOT NULL DEFAULT 'pending',
    "indexed_at" TIMESTAMP(3),
    "removed_at" TIMESTAMP(3),

    CONSTRAINT "vector_index_entries_pkey" PRIMARY KEY ("vector_index_entry_id")
);

-- CreateTable
CREATE TABLE "indexing_runs" (
    "indexing_run_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "job_run_id" UUID,
    "vector_index_id" UUID NOT NULL,
    "batch_key" TEXT,
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "entries_attempted" INTEGER NOT NULL DEFAULT 0,
    "entries_indexed" INTEGER NOT NULL DEFAULT 0,
    "entries_failed" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "indexing_runs_pkey" PRIMARY KEY ("indexing_run_id")
);

-- CreateTable
CREATE TABLE "search_sessions" (
    "search_session_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "auth_session_id" UUID,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "client_context_id" UUID,
    "user_agent_hash" TEXT,
    "ip_hash" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "search_sessions_pkey" PRIMARY KEY ("search_session_id")
);

-- CreateTable
CREATE TABLE "search_queries" (
    "search_query_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "search_session_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "raw_query" TEXT NOT NULL,
    "normalized_query" TEXT,
    "query_hash" TEXT,
    "language" TEXT,
    "top_k" INTEGER NOT NULL DEFAULT 10,
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_queries_pkey" PRIMARY KEY ("search_query_id")
);

-- CreateTable
CREATE TABLE "search_filter_sets" (
    "filter_set_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "search_query_id" UUID NOT NULL,
    "client_id" UUID,
    "fiscal_period_start_id" UUID,
    "fiscal_period_end_id" UUID,
    "permission_scope_hash" TEXT,
    "metadata_filters_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_filter_sets_pkey" PRIMARY KEY ("filter_set_id")
);

-- CreateTable
CREATE TABLE "search_filter_set_categories" (
    "filter_set_id" UUID NOT NULL,
    "document_category_id" UUID NOT NULL,

    CONSTRAINT "search_filter_set_categories_pkey" PRIMARY KEY ("filter_set_id","document_category_id")
);

-- CreateTable
CREATE TABLE "search_filter_set_shared_drives" (
    "filter_set_id" UUID NOT NULL,
    "shared_drive_id" UUID NOT NULL,

    CONSTRAINT "search_filter_set_shared_drives_pkey" PRIMARY KEY ("filter_set_id","shared_drive_id")
);

-- CreateTable
CREATE TABLE "query_embeddings" (
    "query_embedding_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "search_query_id" UUID NOT NULL,
    "embedding_model_id" UUID NOT NULL,
    "query_hash" TEXT,
    "dimension" INTEGER NOT NULL,
    "vector_storage_ref" TEXT,
    "token_count" INTEGER,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "query_embeddings_pkey" PRIMARY KEY ("query_embedding_id")
);

-- CreateTable
CREATE TABLE "api_contract_versions" (
    "contract_version_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "schema_ref" TEXT,
    "applies_to" TEXT,
    "compatibility_status" TEXT,
    "active_from" TIMESTAMP(3),
    "active_to" TIMESTAMP(3),

    CONSTRAINT "api_contract_versions_pkey" PRIMARY KEY ("contract_version_id")
);

-- CreateTable
CREATE TABLE "search_responses" (
    "search_response_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "search_query_id" UUID NOT NULL,
    "response_status" TEXT NOT NULL,
    "total_candidates" INTEGER NOT NULL DEFAULT 0,
    "total_results" INTEGER NOT NULL DEFAULT 0,
    "latency_ms" INTEGER,
    "contract_version_id" UUID,
    "payload_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_responses_pkey" PRIMARY KEY ("search_response_id")
);

-- CreateTable
CREATE TABLE "semantic_query_cache_entries" (
    "query_cache_entry_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "cache_key" TEXT NOT NULL,
    "normalized_query_hash" TEXT NOT NULL,
    "filter_set_hash" TEXT,
    "user_scope_hash" TEXT,
    "cached_response_id" UUID,
    "result_hash" TEXT,
    "status" "CacheStatus" NOT NULL DEFAULT 'valid',
    "ttl_seconds" INTEGER,
    "valid_until" TIMESTAMP(3),
    "hit_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "semantic_query_cache_entries_pkey" PRIMARY KEY ("query_cache_entry_id")
);

-- CreateTable
CREATE TABLE "candidate_results" (
    "candidate_result_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "search_query_id" UUID NOT NULL,
    "vector_index_entry_id" UUID,
    "chunk_id" UUID,
    "document_id" UUID,
    "semantic_score" DECIMAL(8,6),
    "rank_raw" INTEGER,
    "returned_by_index_at" TIMESTAMP(3),
    "metadata_pre_filter_passed" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "candidate_results_pkey" PRIMARY KEY ("candidate_result_id")
);

-- CreateTable
CREATE TABLE "scoring_profiles" (
    "scoring_profile_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "semantic_weight" DECIMAL(5,4) NOT NULL,
    "metadata_weight" DECIMAL(5,4) NOT NULL,
    "recency_weight" DECIMAL(5,4) NOT NULL,
    "bm25_weight" DECIMAL(5,4) NOT NULL,
    "reranker_type" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "scoring_profiles_pkey" PRIMARY KEY ("scoring_profile_id")
);

-- CreateTable
CREATE TABLE "scoring_signals" (
    "scoring_signal_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "candidate_result_id" UUID NOT NULL,
    "signal_type" TEXT NOT NULL,
    "signal_value" DECIMAL(8,6) NOT NULL,
    "weight" DECIMAL(5,4),
    "explanation" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scoring_signals_pkey" PRIMARY KEY ("scoring_signal_id")
);

-- CreateTable
CREATE TABLE "rerank_runs" (
    "rerank_run_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "search_query_id" UUID NOT NULL,
    "scoring_profile_id" UUID,
    "provider" TEXT,
    "model_name" TEXT,
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "candidates_input" INTEGER NOT NULL DEFAULT 0,
    "candidates_output" INTEGER NOT NULL DEFAULT 0,
    "latency_ms" INTEGER,
    "cost_estimate" DECIMAL(10,6),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rerank_runs_pkey" PRIMARY KEY ("rerank_run_id")
);

-- CreateTable
CREATE TABLE "search_results" (
    "search_result_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "search_query_id" UUID NOT NULL,
    "candidate_result_id" UUID NOT NULL,
    "rank_final" INTEGER NOT NULL,
    "final_score" DECIMAL(8,6) NOT NULL,
    "snippet" TEXT,
    "drive_link" TEXT,
    "explanation_json" JSONB,
    "selected_for_response" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_results_pkey" PRIMARY KEY ("search_result_id")
);

-- CreateTable
CREATE TABLE "result_interactions" (
    "result_interaction_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "search_result_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "interaction_type" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dwell_time_ms" INTEGER,
    "feedback_score" INTEGER,
    "feedback_comment" TEXT,
    "metadata_json" JSONB,

    CONSTRAINT "result_interactions_pkey" PRIMARY KEY ("result_interaction_id")
);

-- CreateTable
CREATE TABLE "audit_events" (
    "audit_event_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "actor_type" TEXT NOT NULL,
    "actor_user_id" UUID,
    "actor_ref" TEXT,
    "action" TEXT NOT NULL,
    "resource_type" TEXT NOT NULL,
    "resource_id" UUID,
    "correlation_id" UUID,
    "job_run_id" UUID,
    "search_query_id" UUID,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata_json" JSONB,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("audit_event_id")
);

-- CreateTable
CREATE TABLE "search_analytics_events" (
    "search_analytics_event_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "search_query_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "event_type" TEXT NOT NULL,
    "value" DECIMAL(10,4),
    "metric_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_analytics_events_pkey" PRIMARY KEY ("search_analytics_event_id")
);

-- CreateTable
CREATE TABLE "metric_observations" (
    "metric_observation_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "metric_name" TEXT NOT NULL,
    "component" TEXT,
    "stage_id" UUID,
    "value" DECIMAL(12,4) NOT NULL,
    "unit" TEXT,
    "dimensions_json" JSONB,
    "correlation_id" UUID,
    "observed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "metric_observations_pkey" PRIMARY KEY ("metric_observation_id")
);

-- CreateTable
CREATE TABLE "cost_events" (
    "cost_event_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provider" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "entity_type" TEXT,
    "entity_id" UUID,
    "tokens" INTEGER,
    "units" DECIMAL(12,4),
    "estimated_cost" DECIMAL(10,6) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cost_events_pkey" PRIMARY KEY ("cost_event_id")
);

-- CreateTable
CREATE TABLE "error_events" (
    "error_event_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "correlation_id" UUID,
    "job_run_id" UUID,
    "entity_type" TEXT,
    "entity_id" UUID,
    "stage_id" UUID,
    "integration" "IntegrationCode",
    "error_code" TEXT,
    "safe_error_message" TEXT,
    "recoverable" BOOLEAN NOT NULL DEFAULT true,
    "severity" "Severity" NOT NULL DEFAULT 'medium',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "error_events_pkey" PRIMARY KEY ("error_event_id")
);

-- CreateTable
CREATE TABLE "dead_letter_records" (
    "dead_letter_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "error_event_id" UUID,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID,
    "drive_file_id" TEXT,
    "chunk_id" UUID,
    "job_run_id" UUID,
    "correlation_id" UUID,
    "pipeline_stage" TEXT,
    "integration" "IntegrationCode",
    "error_code" TEXT,
    "safe_error_message" TEXT,
    "raw_error_ref" TEXT,
    "attempt_count" INTEGER NOT NULL DEFAULT 1,
    "first_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL,
    "next_action" "DeadLetterNextAction" NOT NULL DEFAULT 'retry',
    "owner_area" TEXT,
    "severity" "Severity" NOT NULL DEFAULT 'medium',

    CONSTRAINT "dead_letter_records_pkey" PRIMARY KEY ("dead_letter_id")
);

-- CreateTable
CREATE TABLE "alert_events" (
    "alert_event_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "severity" "Severity" NOT NULL,
    "component" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "entity_type" TEXT,
    "entity_id" UUID,
    "correlation_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledged_by_user_id" UUID,
    "acknowledged_at" TIMESTAMP(3),

    CONSTRAINT "alert_events_pkey" PRIMARY KEY ("alert_event_id")
);

-- CreateTable
CREATE TABLE "integration_endpoints" (
    "integration_endpoint_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provider" TEXT NOT NULL,
    "service_name" TEXT NOT NULL,
    "environment" TEXT NOT NULL,
    "region" TEXT,
    "base_resource" TEXT,
    "auth_profile_key" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_health_check_at" TIMESTAMP(3),

    CONSTRAINT "integration_endpoints_pkey" PRIMARY KEY ("integration_endpoint_id")
);

-- CreateTable
CREATE TABLE "system_configurations" (
    "configuration_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "key" TEXT NOT NULL,
    "value_json" JSONB NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'global',
    "version" INTEGER NOT NULL DEFAULT 1,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by_user_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'active',

    CONSTRAINT "system_configurations_pkey" PRIMARY KEY ("configuration_id")
);

-- CreateTable
CREATE TABLE "evaluation_queries" (
    "evaluation_query_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "query_text" TEXT NOT NULL,
    "domain" TEXT,
    "difficulty" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evaluation_queries_pkey" PRIMARY KEY ("evaluation_query_id")
);

-- CreateTable
CREATE TABLE "evaluation_query_expected_results" (
    "evaluation_expected_result_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "evaluation_query_id" UUID NOT NULL,
    "document_id" UUID,
    "chunk_id" UUID,
    "relevance_grade" INTEGER NOT NULL,
    "notes" TEXT,

    CONSTRAINT "evaluation_query_expected_results_pkey" PRIMARY KEY ("evaluation_expected_result_id")
);

-- CreateTable
CREATE TABLE "evaluation_runs" (
    "evaluation_run_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "scoring_profile_id" UUID,
    "vector_index_id" UUID,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "notes" TEXT,

    CONSTRAINT "evaluation_runs_pkey" PRIMARY KEY ("evaluation_run_id")
);

-- CreateTable
CREATE TABLE "evaluation_metrics" (
    "evaluation_metric_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "evaluation_run_id" UUID NOT NULL,
    "metric_name" TEXT NOT NULL,
    "k" INTEGER,
    "value" DECIMAL(8,6) NOT NULL,
    "sample_size" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evaluation_metrics_pkey" PRIMARY KEY ("evaluation_metric_id")
);

-- CreateTable
CREATE TABLE "prompt_templates" (
    "prompt_template_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "template_text" TEXT NOT NULL,
    "input_contract_version_id" UUID,
    "output_contract_version_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prompt_templates_pkey" PRIMARY KEY ("prompt_template_id")
);

-- CreateTable
CREATE TABLE "llm_generated_answers" (
    "llm_answer_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "search_query_id" UUID NOT NULL,
    "prompt_template_id" UUID,
    "model_name" TEXT NOT NULL,
    "generated_text_hash" TEXT,
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "latency_ms" INTEGER,
    "cost_estimate" DECIMAL(10,6),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "llm_generated_answers_pkey" PRIMARY KEY ("llm_answer_id")
);

-- CreateTable
CREATE TABLE "llm_answer_citations" (
    "llm_answer_id" UUID NOT NULL,
    "search_result_id" UUID NOT NULL,
    "citation_order" INTEGER NOT NULL,

    CONSTRAINT "llm_answer_citations_pkey" PRIMARY KEY ("llm_answer_id","search_result_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_key_key" ON "tenants"("key");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_email_key" ON "users"("tenant_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "google_identities_google_subject_key" ON "google_identities"("google_subject");

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_session_hash_key" ON "auth_sessions"("session_hash");

-- CreateIndex
CREATE UNIQUE INDEX "access_groups_tenant_id_key_key" ON "access_groups"("tenant_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "roles_tenant_id_key_key" ON "roles"("tenant_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE UNIQUE INDEX "shared_drives_tenant_id_drive_id_key" ON "shared_drives"("tenant_id", "drive_id");

-- CreateIndex
CREATE UNIQUE INDEX "drive_folders_tenant_id_drive_folder_id_key" ON "drive_folders"("tenant_id", "drive_folder_id");

-- CreateIndex
CREATE UNIQUE INDEX "clients_tenant_id_rfc_key" ON "clients"("tenant_id", "rfc");

-- CreateIndex
CREATE UNIQUE INDEX "fiscal_periods_tenant_id_fiscal_year_fiscal_month_key" ON "fiscal_periods"("tenant_id", "fiscal_year", "fiscal_month");

-- CreateIndex
CREATE UNIQUE INDEX "document_categories_code_key" ON "document_categories"("code");

-- CreateIndex
CREATE UNIQUE INDEX "supported_file_type_rules_mime_type_extension_key" ON "supported_file_type_rules"("mime_type", "extension");

-- CreateIndex
CREATE UNIQUE INDEX "source_files_tenant_id_drive_file_id_key" ON "source_files"("tenant_id", "drive_file_id");

-- CreateIndex
CREATE UNIQUE INDEX "documents_tenant_id_source_file_id_key" ON "documents"("tenant_id", "source_file_id");

-- CreateIndex
CREATE UNIQUE INDEX "pipeline_stages_code_key" ON "pipeline_stages"("code");

-- CreateIndex
CREATE UNIQUE INDEX "document_pages_document_version_id_page_number_key" ON "document_pages"("document_version_id", "page_number");

-- CreateIndex
CREATE UNIQUE INDEX "chunking_rule_versions_name_version_key" ON "chunking_rule_versions"("name", "version");

-- CreateIndex
CREATE UNIQUE INDEX "embedding_models_provider_model_name_version_key" ON "embedding_models"("provider", "model_name", "version");

-- CreateIndex
CREATE UNIQUE INDEX "embedding_cache_entries_cache_key_key" ON "embedding_cache_entries"("cache_key");

-- CreateIndex
CREATE UNIQUE INDEX "vector_indexes_index_name_key" ON "vector_indexes"("index_name");

-- CreateIndex
CREATE UNIQUE INDEX "search_filter_sets_search_query_id_key" ON "search_filter_sets"("search_query_id");

-- CreateIndex
CREATE UNIQUE INDEX "query_embeddings_search_query_id_key" ON "query_embeddings"("search_query_id");

-- CreateIndex
CREATE UNIQUE INDEX "api_contract_versions_name_version_key" ON "api_contract_versions"("name", "version");

-- CreateIndex
CREATE UNIQUE INDEX "search_responses_search_query_id_key" ON "search_responses"("search_query_id");

-- CreateIndex
CREATE UNIQUE INDEX "semantic_query_cache_entries_cache_key_key" ON "semantic_query_cache_entries"("cache_key");

-- CreateIndex
CREATE UNIQUE INDEX "scoring_profiles_name_version_key" ON "scoring_profiles"("name", "version");

-- CreateIndex
CREATE INDEX "audit_events_tenant_id_timestamp_idx" ON "audit_events"("tenant_id", "timestamp");

-- CreateIndex
CREATE INDEX "audit_events_resource_type_resource_id_idx" ON "audit_events"("resource_type", "resource_id");

-- CreateIndex
CREATE INDEX "metric_observations_metric_name_observed_at_idx" ON "metric_observations"("metric_name", "observed_at");

-- CreateIndex
CREATE INDEX "cost_events_provider_occurred_at_idx" ON "cost_events"("provider", "occurred_at");

-- CreateIndex
CREATE INDEX "error_events_severity_created_at_idx" ON "error_events"("severity", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "dead_letter_records_error_event_id_key" ON "dead_letter_records"("error_event_id");

-- CreateIndex
CREATE INDEX "dead_letter_records_next_action_severity_idx" ON "dead_letter_records"("next_action", "severity");

-- CreateIndex
CREATE INDEX "alert_events_severity_status_idx" ON "alert_events"("severity", "status");

-- CreateIndex
CREATE UNIQUE INDEX "integration_endpoints_provider_service_name_environment_key" ON "integration_endpoints"("provider", "service_name", "environment");

-- CreateIndex
CREATE UNIQUE INDEX "system_configurations_tenant_id_key_version_key" ON "system_configurations"("tenant_id", "key", "version");

-- CreateIndex
CREATE UNIQUE INDEX "prompt_templates_name_version_key" ON "prompt_templates"("name", "version");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_identities" ADD CONSTRAINT "google_identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_google_identity_id_fkey" FOREIGN KEY ("google_identity_id") REFERENCES "google_identities"("google_identity_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_groups" ADD CONSTRAINT "access_groups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "principals" ADD CONSTRAINT "principals_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "principals" ADD CONSTRAINT "principals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "principals" ADD CONSTRAINT "principals_access_group_id_fkey" FOREIGN KEY ("access_group_id") REFERENCES "access_groups"("access_group_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_access_group_id_fkey" FOREIGN KEY ("access_group_id") REFERENCES "access_groups"("access_group_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_member_principal_id_fkey" FOREIGN KEY ("member_principal_id") REFERENCES "principals"("principal_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("role_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("permission_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_principal_id_fkey" FOREIGN KEY ("principal_id") REFERENCES "principals"("principal_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("role_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_policies" ADD CONSTRAINT "access_policies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_policies" ADD CONSTRAINT "access_policies_principal_id_fkey" FOREIGN KEY ("principal_id") REFERENCES "principals"("principal_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_access_grants" ADD CONSTRAINT "document_access_grants_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("document_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_access_grants" ADD CONSTRAINT "document_access_grants_principal_id_fkey" FOREIGN KEY ("principal_id") REFERENCES "principals"("principal_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_access_grants" ADD CONSTRAINT "document_access_grants_inherited_from_folder_id_fkey" FOREIGN KEY ("inherited_from_folder_id") REFERENCES "drive_folders"("folder_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raci_responsibilities" ADD CONSTRAINT "raci_responsibilities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raci_responsibilities" ADD CONSTRAINT "raci_responsibilities_principal_id_fkey" FOREIGN KEY ("principal_id") REFERENCES "principals"("principal_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retention_policies" ADD CONSTRAINT "retention_policies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retention_policies" ADD CONSTRAINT "retention_policies_owner_group_id_fkey" FOREIGN KEY ("owner_group_id") REFERENCES "access_groups"("access_group_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shared_drives" ADD CONSTRAINT "shared_drives_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shared_drives" ADD CONSTRAINT "shared_drives_owner_group_id_fkey" FOREIGN KEY ("owner_group_id") REFERENCES "access_groups"("access_group_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drive_folders" ADD CONSTRAINT "drive_folders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drive_folders" ADD CONSTRAINT "drive_folders_shared_drive_id_fkey" FOREIGN KEY ("shared_drive_id") REFERENCES "shared_drives"("shared_drive_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drive_folders" ADD CONSTRAINT "drive_folders_parent_folder_id_fkey" FOREIGN KEY ("parent_folder_id") REFERENCES "drive_folders"("folder_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_rules" ADD CONSTRAINT "folder_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_rules" ADD CONSTRAINT "folder_rules_scope_folder_id_fkey" FOREIGN KEY ("scope_folder_id") REFERENCES "drive_folders"("folder_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_rules" ADD CONSTRAINT "folder_rules_default_document_category_id_fkey" FOREIGN KEY ("default_document_category_id") REFERENCES "document_categories"("document_category_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_rules" ADD CONSTRAINT "folder_rules_retention_policy_id_fkey" FOREIGN KEY ("retention_policy_id") REFERENCES "retention_policies"("retention_policy_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_root_folder_id_fkey" FOREIGN KEY ("root_folder_id") REFERENCES "drive_folders"("folder_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_categories" ADD CONSTRAINT "document_categories_default_retention_policy_id_fkey" FOREIGN KEY ("default_retention_policy_id") REFERENCES "retention_policies"("retention_policy_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_files" ADD CONSTRAINT "source_files_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_files" ADD CONSTRAINT "source_files_shared_drive_id_fkey" FOREIGN KEY ("shared_drive_id") REFERENCES "shared_drives"("shared_drive_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_files" ADD CONSTRAINT "source_files_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "drive_folders"("folder_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_source_file_id_fkey" FOREIGN KEY ("source_file_id") REFERENCES "source_files"("source_file_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("client_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_document_category_id_fkey" FOREIGN KEY ("document_category_id") REFERENCES "document_categories"("document_category_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_fiscal_period_id_fkey" FOREIGN KEY ("fiscal_period_id") REFERENCES "fiscal_periods"("fiscal_period_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("document_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_metadata" ADD CONSTRAINT "document_metadata_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("document_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "processing_decisions" ADD CONSTRAINT "processing_decisions_document_version_id_fkey" FOREIGN KEY ("document_version_id") REFERENCES "document_versions"("document_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "processing_decisions" ADD CONSTRAINT "processing_decisions_supported_file_type_rule_id_fkey" FOREIGN KEY ("supported_file_type_rule_id") REFERENCES "supported_file_type_rules"("supported_file_type_rule_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_job_definitions" ADD CONSTRAINT "pipeline_job_definitions_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "pipeline_stages"("pipeline_stage_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_job_definitions" ADD CONSTRAINT "pipeline_job_definitions_retry_policy_id_fkey" FOREIGN KEY ("retry_policy_id") REFERENCES "retry_policies"("retry_policy_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_job_runs" ADD CONSTRAINT "pipeline_job_runs_job_definition_id_fkey" FOREIGN KEY ("job_definition_id") REFERENCES "pipeline_job_definitions"("job_definition_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_job_runs" ADD CONSTRAINT "pipeline_job_runs_triggered_by_user_id_fkey" FOREIGN KEY ("triggered_by_user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_attempts" ADD CONSTRAINT "job_attempts_job_run_id_fkey" FOREIGN KEY ("job_run_id") REFERENCES "pipeline_job_runs"("job_run_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_state_transitions" ADD CONSTRAINT "pipeline_state_transitions_job_run_id_fkey" FOREIGN KEY ("job_run_id") REFERENCES "pipeline_job_runs"("job_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_state_transitions" ADD CONSTRAINT "pipeline_state_transitions_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invalidation_events" ADD CONSTRAINT "invalidation_events_detected_by_job_run_id_fkey" FOREIGN KEY ("detected_by_job_run_id") REFERENCES "pipeline_job_runs"("job_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extraction_runs" ADD CONSTRAINT "extraction_runs_document_version_id_fkey" FOREIGN KEY ("document_version_id") REFERENCES "document_versions"("document_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extraction_runs" ADD CONSTRAINT "extraction_runs_job_run_id_fkey" FOREIGN KEY ("job_run_id") REFERENCES "pipeline_job_runs"("job_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extracted_contents" ADD CONSTRAINT "extracted_contents_extraction_run_id_fkey" FOREIGN KEY ("extraction_run_id") REFERENCES "extraction_runs"("extraction_run_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extracted_contents" ADD CONSTRAINT "extracted_contents_document_version_id_fkey" FOREIGN KEY ("document_version_id") REFERENCES "document_versions"("document_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_pages" ADD CONSTRAINT "document_pages_document_version_id_fkey" FOREIGN KEY ("document_version_id") REFERENCES "document_versions"("document_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ocr_layout_runs" ADD CONSTRAINT "ocr_layout_runs_extraction_run_id_fkey" FOREIGN KEY ("extraction_run_id") REFERENCES "extraction_runs"("extraction_run_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "layout_blocks" ADD CONSTRAINT "layout_blocks_ocr_run_id_fkey" FOREIGN KEY ("ocr_run_id") REFERENCES "ocr_layout_runs"("ocr_run_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "layout_blocks" ADD CONSTRAINT "layout_blocks_document_page_id_fkey" FOREIGN KEY ("document_page_id") REFERENCES "document_pages"("document_page_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extracted_tables" ADD CONSTRAINT "extracted_tables_document_page_id_fkey" FOREIGN KEY ("document_page_id") REFERENCES "document_pages"("document_page_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extracted_tables" ADD CONSTRAINT "extracted_tables_ocr_run_id_fkey" FOREIGN KEY ("ocr_run_id") REFERENCES "ocr_layout_runs"("ocr_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "image_assets" ADD CONSTRAINT "image_assets_document_page_id_fkey" FOREIGN KEY ("document_page_id") REFERENCES "document_pages"("document_page_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "image_assets" ADD CONSTRAINT "image_assets_source_file_id_fkey" FOREIGN KEY ("source_file_id") REFERENCES "source_files"("source_file_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "normalization_runs" ADD CONSTRAINT "normalization_runs_document_version_id_fkey" FOREIGN KEY ("document_version_id") REFERENCES "document_versions"("document_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "normalization_runs" ADD CONSTRAINT "normalization_runs_extraction_run_id_fkey" FOREIGN KEY ("extraction_run_id") REFERENCES "extraction_runs"("extraction_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "normalized_texts" ADD CONSTRAINT "normalized_texts_normalization_run_id_fkey" FOREIGN KEY ("normalization_run_id") REFERENCES "normalization_runs"("normalization_run_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "normalized_texts" ADD CONSTRAINT "normalized_texts_document_version_id_fkey" FOREIGN KEY ("document_version_id") REFERENCES "document_versions"("document_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semantic_chunks" ADD CONSTRAINT "semantic_chunks_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("document_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semantic_chunks" ADD CONSTRAINT "semantic_chunks_document_version_id_fkey" FOREIGN KEY ("document_version_id") REFERENCES "document_versions"("document_version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semantic_chunks" ADD CONSTRAINT "semantic_chunks_normalized_text_id_fkey" FOREIGN KEY ("normalized_text_id") REFERENCES "normalized_texts"("normalized_text_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semantic_chunks" ADD CONSTRAINT "semantic_chunks_chunking_rule_version_id_fkey" FOREIGN KEY ("chunking_rule_version_id") REFERENCES "chunking_rule_versions"("chunking_rule_version_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chunk_asset_links" ADD CONSTRAINT "chunk_asset_links_chunk_id_fkey" FOREIGN KEY ("chunk_id") REFERENCES "semantic_chunks"("chunk_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "embedding_batch_runs" ADD CONSTRAINT "embedding_batch_runs_job_run_id_fkey" FOREIGN KEY ("job_run_id") REFERENCES "pipeline_job_runs"("job_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "embedding_batch_runs" ADD CONSTRAINT "embedding_batch_runs_embedding_model_id_fkey" FOREIGN KEY ("embedding_model_id") REFERENCES "embedding_models"("embedding_model_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "embedding_cache_entries" ADD CONSTRAINT "embedding_cache_entries_chunk_id_fkey" FOREIGN KEY ("chunk_id") REFERENCES "semantic_chunks"("chunk_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "embedding_cache_entries" ADD CONSTRAINT "embedding_cache_entries_embedding_model_id_fkey" FOREIGN KEY ("embedding_model_id") REFERENCES "embedding_models"("embedding_model_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chunk_embeddings" ADD CONSTRAINT "chunk_embeddings_chunk_id_fkey" FOREIGN KEY ("chunk_id") REFERENCES "semantic_chunks"("chunk_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chunk_embeddings" ADD CONSTRAINT "chunk_embeddings_embedding_model_id_fkey" FOREIGN KEY ("embedding_model_id") REFERENCES "embedding_models"("embedding_model_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chunk_embeddings" ADD CONSTRAINT "chunk_embeddings_cache_entry_id_fkey" FOREIGN KEY ("cache_entry_id") REFERENCES "embedding_cache_entries"("embedding_cache_entry_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chunk_embeddings" ADD CONSTRAINT "chunk_embeddings_embedding_batch_run_id_fkey" FOREIGN KEY ("embedding_batch_run_id") REFERENCES "embedding_batch_runs"("embedding_batch_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vector_index_entries" ADD CONSTRAINT "vector_index_entries_vector_index_id_fkey" FOREIGN KEY ("vector_index_id") REFERENCES "vector_indexes"("vector_index_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vector_index_entries" ADD CONSTRAINT "vector_index_entries_embedding_id_fkey" FOREIGN KEY ("embedding_id") REFERENCES "chunk_embeddings"("embedding_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vector_index_entries" ADD CONSTRAINT "vector_index_entries_chunk_id_fkey" FOREIGN KEY ("chunk_id") REFERENCES "semantic_chunks"("chunk_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vector_index_entries" ADD CONSTRAINT "vector_index_entries_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("document_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "indexing_runs" ADD CONSTRAINT "indexing_runs_job_run_id_fkey" FOREIGN KEY ("job_run_id") REFERENCES "pipeline_job_runs"("job_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "indexing_runs" ADD CONSTRAINT "indexing_runs_vector_index_id_fkey" FOREIGN KEY ("vector_index_id") REFERENCES "vector_indexes"("vector_index_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_sessions" ADD CONSTRAINT "search_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_sessions" ADD CONSTRAINT "search_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_sessions" ADD CONSTRAINT "search_sessions_auth_session_id_fkey" FOREIGN KEY ("auth_session_id") REFERENCES "auth_sessions"("auth_session_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_sessions" ADD CONSTRAINT "search_sessions_client_context_id_fkey" FOREIGN KEY ("client_context_id") REFERENCES "clients"("client_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_queries" ADD CONSTRAINT "search_queries_search_session_id_fkey" FOREIGN KEY ("search_session_id") REFERENCES "search_sessions"("search_session_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_queries" ADD CONSTRAINT "search_queries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_filter_sets" ADD CONSTRAINT "search_filter_sets_search_query_id_fkey" FOREIGN KEY ("search_query_id") REFERENCES "search_queries"("search_query_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_filter_sets" ADD CONSTRAINT "search_filter_sets_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("client_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_filter_sets" ADD CONSTRAINT "search_filter_sets_fiscal_period_start_id_fkey" FOREIGN KEY ("fiscal_period_start_id") REFERENCES "fiscal_periods"("fiscal_period_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_filter_sets" ADD CONSTRAINT "search_filter_sets_fiscal_period_end_id_fkey" FOREIGN KEY ("fiscal_period_end_id") REFERENCES "fiscal_periods"("fiscal_period_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_filter_set_categories" ADD CONSTRAINT "search_filter_set_categories_filter_set_id_fkey" FOREIGN KEY ("filter_set_id") REFERENCES "search_filter_sets"("filter_set_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_filter_set_categories" ADD CONSTRAINT "search_filter_set_categories_document_category_id_fkey" FOREIGN KEY ("document_category_id") REFERENCES "document_categories"("document_category_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_filter_set_shared_drives" ADD CONSTRAINT "search_filter_set_shared_drives_filter_set_id_fkey" FOREIGN KEY ("filter_set_id") REFERENCES "search_filter_sets"("filter_set_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_filter_set_shared_drives" ADD CONSTRAINT "search_filter_set_shared_drives_shared_drive_id_fkey" FOREIGN KEY ("shared_drive_id") REFERENCES "shared_drives"("shared_drive_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "query_embeddings" ADD CONSTRAINT "query_embeddings_search_query_id_fkey" FOREIGN KEY ("search_query_id") REFERENCES "search_queries"("search_query_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "query_embeddings" ADD CONSTRAINT "query_embeddings_embedding_model_id_fkey" FOREIGN KEY ("embedding_model_id") REFERENCES "embedding_models"("embedding_model_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_responses" ADD CONSTRAINT "search_responses_search_query_id_fkey" FOREIGN KEY ("search_query_id") REFERENCES "search_queries"("search_query_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_responses" ADD CONSTRAINT "search_responses_contract_version_id_fkey" FOREIGN KEY ("contract_version_id") REFERENCES "api_contract_versions"("contract_version_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semantic_query_cache_entries" ADD CONSTRAINT "semantic_query_cache_entries_cached_response_id_fkey" FOREIGN KEY ("cached_response_id") REFERENCES "search_responses"("search_response_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_results" ADD CONSTRAINT "candidate_results_search_query_id_fkey" FOREIGN KEY ("search_query_id") REFERENCES "search_queries"("search_query_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_results" ADD CONSTRAINT "candidate_results_vector_index_entry_id_fkey" FOREIGN KEY ("vector_index_entry_id") REFERENCES "vector_index_entries"("vector_index_entry_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_results" ADD CONSTRAINT "candidate_results_chunk_id_fkey" FOREIGN KEY ("chunk_id") REFERENCES "semantic_chunks"("chunk_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_results" ADD CONSTRAINT "candidate_results_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("document_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scoring_signals" ADD CONSTRAINT "scoring_signals_candidate_result_id_fkey" FOREIGN KEY ("candidate_result_id") REFERENCES "candidate_results"("candidate_result_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rerank_runs" ADD CONSTRAINT "rerank_runs_search_query_id_fkey" FOREIGN KEY ("search_query_id") REFERENCES "search_queries"("search_query_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rerank_runs" ADD CONSTRAINT "rerank_runs_scoring_profile_id_fkey" FOREIGN KEY ("scoring_profile_id") REFERENCES "scoring_profiles"("scoring_profile_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_results" ADD CONSTRAINT "search_results_search_query_id_fkey" FOREIGN KEY ("search_query_id") REFERENCES "search_queries"("search_query_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_results" ADD CONSTRAINT "search_results_candidate_result_id_fkey" FOREIGN KEY ("candidate_result_id") REFERENCES "candidate_results"("candidate_result_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_interactions" ADD CONSTRAINT "result_interactions_search_result_id_fkey" FOREIGN KEY ("search_result_id") REFERENCES "search_results"("search_result_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_interactions" ADD CONSTRAINT "result_interactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_job_run_id_fkey" FOREIGN KEY ("job_run_id") REFERENCES "pipeline_job_runs"("job_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_search_query_id_fkey" FOREIGN KEY ("search_query_id") REFERENCES "search_queries"("search_query_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_analytics_events" ADD CONSTRAINT "search_analytics_events_search_query_id_fkey" FOREIGN KEY ("search_query_id") REFERENCES "search_queries"("search_query_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_analytics_events" ADD CONSTRAINT "search_analytics_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "metric_observations" ADD CONSTRAINT "metric_observations_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "pipeline_stages"("pipeline_stage_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "error_events" ADD CONSTRAINT "error_events_job_run_id_fkey" FOREIGN KEY ("job_run_id") REFERENCES "pipeline_job_runs"("job_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "error_events" ADD CONSTRAINT "error_events_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "pipeline_stages"("pipeline_stage_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dead_letter_records" ADD CONSTRAINT "dead_letter_records_error_event_id_fkey" FOREIGN KEY ("error_event_id") REFERENCES "error_events"("error_event_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dead_letter_records" ADD CONSTRAINT "dead_letter_records_chunk_id_fkey" FOREIGN KEY ("chunk_id") REFERENCES "semantic_chunks"("chunk_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dead_letter_records" ADD CONSTRAINT "dead_letter_records_job_run_id_fkey" FOREIGN KEY ("job_run_id") REFERENCES "pipeline_job_runs"("job_run_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_events" ADD CONSTRAINT "alert_events_acknowledged_by_user_id_fkey" FOREIGN KEY ("acknowledged_by_user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system_configurations" ADD CONSTRAINT "system_configurations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system_configurations" ADD CONSTRAINT "system_configurations_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_queries" ADD CONSTRAINT "evaluation_queries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_query_expected_results" ADD CONSTRAINT "evaluation_query_expected_results_evaluation_query_id_fkey" FOREIGN KEY ("evaluation_query_id") REFERENCES "evaluation_queries"("evaluation_query_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_query_expected_results" ADD CONSTRAINT "evaluation_query_expected_results_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("document_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_query_expected_results" ADD CONSTRAINT "evaluation_query_expected_results_chunk_id_fkey" FOREIGN KEY ("chunk_id") REFERENCES "semantic_chunks"("chunk_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_runs" ADD CONSTRAINT "evaluation_runs_scoring_profile_id_fkey" FOREIGN KEY ("scoring_profile_id") REFERENCES "scoring_profiles"("scoring_profile_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_runs" ADD CONSTRAINT "evaluation_runs_vector_index_id_fkey" FOREIGN KEY ("vector_index_id") REFERENCES "vector_indexes"("vector_index_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_metrics" ADD CONSTRAINT "evaluation_metrics_evaluation_run_id_fkey" FOREIGN KEY ("evaluation_run_id") REFERENCES "evaluation_runs"("evaluation_run_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prompt_templates" ADD CONSTRAINT "prompt_templates_input_contract_version_id_fkey" FOREIGN KEY ("input_contract_version_id") REFERENCES "api_contract_versions"("contract_version_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prompt_templates" ADD CONSTRAINT "prompt_templates_output_contract_version_id_fkey" FOREIGN KEY ("output_contract_version_id") REFERENCES "api_contract_versions"("contract_version_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "llm_generated_answers" ADD CONSTRAINT "llm_generated_answers_search_query_id_fkey" FOREIGN KEY ("search_query_id") REFERENCES "search_queries"("search_query_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "llm_generated_answers" ADD CONSTRAINT "llm_generated_answers_prompt_template_id_fkey" FOREIGN KEY ("prompt_template_id") REFERENCES "prompt_templates"("prompt_template_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "llm_answer_citations" ADD CONSTRAINT "llm_answer_citations_llm_answer_id_fkey" FOREIGN KEY ("llm_answer_id") REFERENCES "llm_generated_answers"("llm_answer_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "llm_answer_citations" ADD CONSTRAINT "llm_answer_citations_search_result_id_fkey" FOREIGN KEY ("search_result_id") REFERENCES "search_results"("search_result_id") ON DELETE RESTRICT ON UPDATE CASCADE;

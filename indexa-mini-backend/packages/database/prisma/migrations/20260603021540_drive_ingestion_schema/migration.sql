-- CreateEnum
CREATE TYPE "DiscoveryStatus" AS ENUM ('pending', 'discovered', 'updated', 'unchanged', 'failed', 'deleted');

-- AlterTable
ALTER TABLE "shared_drives" ADD COLUMN     "enabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "root_folder_id" UUID;

-- AlterTable
ALTER TABLE "source_files" ADD COLUMN     "discovery_status" "DiscoveryStatus" NOT NULL DEFAULT 'pending',
ADD COLUMN     "drive_version" TEXT,
ADD COLUMN     "is_folder" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "md5_checksum" TEXT,
ADD COLUMN     "path" TEXT;

-- CreateTable
CREATE TABLE "ingestion_runs" (
    "ingestion_run_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shared_drive_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'pending',
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "discovered" INTEGER NOT NULL DEFAULT 0,
    "created" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "unchanged" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "error_summary" TEXT,
    "correlation_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ingestion_runs_pkey" PRIMARY KEY ("ingestion_run_id")
);

-- CreateTable
CREATE TABLE "ingestion_file_errors" (
    "ingestion_file_error_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ingestion_run_id" UUID NOT NULL,
    "drive_file_id" TEXT,
    "source_file_id" UUID,
    "file_name" TEXT,
    "error_code" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "retryable" BOOLEAN NOT NULL DEFAULT true,
    "attempt_count" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ingestion_file_errors_pkey" PRIMARY KEY ("ingestion_file_error_id")
);

-- CreateIndex
CREATE INDEX "ingestion_runs_shared_drive_id_status_idx" ON "ingestion_runs"("shared_drive_id", "status");

-- CreateIndex
CREATE INDEX "ingestion_runs_tenant_id_created_at_idx" ON "ingestion_runs"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "ingestion_file_errors_ingestion_run_id_error_code_idx" ON "ingestion_file_errors"("ingestion_run_id", "error_code");

-- CreateIndex
CREATE INDEX "source_files_shared_drive_id_discovery_status_idx" ON "source_files"("shared_drive_id", "discovery_status");

-- CreateIndex
CREATE INDEX "source_files_shared_drive_id_mime_type_idx" ON "source_files"("shared_drive_id", "mime_type");

-- CreateIndex
CREATE INDEX "source_files_shared_drive_id_modified_time_idx" ON "source_files"("shared_drive_id", "modified_time");

-- AddForeignKey
ALTER TABLE "shared_drives" ADD CONSTRAINT "shared_drives_root_folder_id_fkey" FOREIGN KEY ("root_folder_id") REFERENCES "drive_folders"("folder_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingestion_runs" ADD CONSTRAINT "ingestion_runs_shared_drive_id_fkey" FOREIGN KEY ("shared_drive_id") REFERENCES "shared_drives"("shared_drive_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingestion_file_errors" ADD CONSTRAINT "ingestion_file_errors_ingestion_run_id_fkey" FOREIGN KEY ("ingestion_run_id") REFERENCES "ingestion_runs"("ingestion_run_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingestion_file_errors" ADD CONSTRAINT "ingestion_file_errors_source_file_id_fkey" FOREIGN KEY ("source_file_id") REFERENCES "source_files"("source_file_id") ON DELETE SET NULL ON UPDATE CASCADE;

# @indexa/database

Prisma database package for Indexa Mini. Contains the schema, migrations, seed, and exports the generated Prisma Client.

## Prerequisites

- PostgreSQL 16+ running locally (default: `localhost:5432`)
- `DATABASE_URL` set in root `.env` (see `.env.example`)

## Commands

Run from `packages/database/`:

```bash
# Validate schema
pnpm prisma validate

# Generate Prisma Client (after schema changes)
pnpm prisma generate

# Create and apply a new migration
pnpm prisma migrate dev --name <migration-name>

# Apply migrations (CI/production)
pnpm prisma migrate deploy

# Reset database (drop + migrate + seed)
pnpm prisma migrate reset

# Run seed
pnpm prisma db seed

# Open Prisma Studio (visual DB editor)
pnpm prisma studio
```

## Usage from other packages

```typescript
import { PrismaClient } from '@indexa/database';

const prisma = new PrismaClient();
```

## Schema

The full schema is defined in `prisma/schema.prisma` and mirrors the ERD at `docs/database/indexa_mini_db_erd.mmd`.

Key domains:

- **Identity & Auth**: tenants, users, google_identities, auth_sessions
- **RBAC & Policy**: roles, permissions, access_policies
- **Document Storage**: shared_drives, drive_folders, source_files, documents
- **Pipeline**: pipeline_stages, pipeline_job_runs, job_attempts
- **Extraction & OCR**: extraction_runs, ocr_layout_runs, layout_blocks
- **Normalization & Chunking**: normalization_runs, semantic_chunks
- **Embeddings & Vector**: embedding_models, chunk_embeddings, vector_indexes
- **Search**: search_sessions, search_queries, search_results
- **Observability**: audit_events, error_events, dead_letter_records
- **Evaluation & LLM**: evaluation_runs, prompt_templates, llm_generated_answers

# indexa-mini-backend

Backend monorepo for Indexa Mini.

## Scope

PVTT-183 / PVTT-201 initializes the backend repository only:

- NestJS API app in `apps/api`.
- Worker entrypoints in `apps/ingestion-worker` and `apps/indexing-worker`.
- Internal pnpm workspace packages under `packages/*`.
- Health endpoint at `GET /health`.
- Placeholder environment documentation with no secrets.

Out of scope for this scaffold: Prisma schema, Google Drive integration, Vertex AI integration, Docker images, CI/CD and Terraform.

## Requirements

- Node.js 22+
- pnpm 10+

```bash
corepack enable
corepack prepare pnpm@latest --activate
pnpm install
```

## Common commands

```bash
pnpm build
pnpm start:dev
pnpm lint
pnpm test
pnpm verify
```

## Health check

```bash
pnpm start:dev
curl http://localhost:3000/health
```

Expected response:

```json
{
	"status": "ok",
	"service": "indexa-mini-api",
	"timestamp": "..."
}
```

## Workspace policy

This repo intentionally uses pnpm workspaces and Nest CLI monorepo metadata. Do not add Nx, Turborepo or another orchestration layer unless an ADR is approved.

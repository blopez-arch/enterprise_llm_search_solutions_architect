# Copilot Instructions

You are working on PVTT-201 under story PVTT-183.

Rules:

1. Keep the repository Tier 1 simple: pnpm workspaces + Nest CLI metadata only.
2. Do not add Nx, Turborepo or similar orchestration tools.
3. Do not implement real Prisma schema, Google Drive client, Vertex AI client, Docker or CI/CD in this task.
4. Do not commit secrets, service-account JSON files or real environment values.
5. Before editing, propose a concise plan and affected files.
6. After editing, run `pnpm build`, `pnpm lint` and `pnpm test`.
7. Use Conventional Commits.

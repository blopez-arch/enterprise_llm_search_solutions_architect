# Contract Guidelines

## What is `@indexa/contracts`?

A pure TypeScript package that defines the contractual boundary between all Indexa Mini runtimes:

- Cloud Run API (NestJS)
- Cloud Run Jobs (workers)
- PostgreSQL schemas (type mapping)
- Vertex AI Vector Search (index entry types)
- Frontend (React/Vite)

## Fundamental Rules

### 1. No runtime dependencies

This package must **never** import:

- NestJS (`@nestjs/*`)
- React (`react`, `react-dom`)
- Prisma (`@prisma/client`)
- Google Cloud SDKs (`@google-cloud/*`)
- Vertex AI SDKs
- Any HTTP client, ORM, or framework

The only allowed dependencies are TypeScript itself (devDependency) and `rimraf` for cleanup.

### 2. No business logic

Contracts define **shapes**, not **behavior**. Do not add:

- Validation functions (use class-validator/Zod in consumers)
- Transformation logic
- API call implementations
- Database queries
- Conditional logic beyond type narrowing

### 3. No secrets or sensitive data

Never include in source or examples:

- API keys, tokens, service account keys
- Real user emails, names, or PII
- Real RFC values
- Internal URLs or IPs
- Real Google Drive file IDs
- Real vector embeddings

### 4. Types-first

- Prefer `type` and `interface` over `class`.
- Exported values must be constants (`as const` arrays) or pure functions (e.g., `formatContractVersion`).
- Use branded (opaque) types for domain IDs to prevent cross-assignment.

### 5. Barrel exports

All public API goes through `src/index.ts`. Consumers must import from `@indexa/contracts` — never from internal paths like `@indexa/contracts/dist/search`.

### 6. Semver compliance

- **Major**: breaking changes (removed types, renamed fields, changed enum values).
- **Minor**: new types, new optional fields, new exports.
- **Patch**: documentation, example updates, test fixes.

## Adding New Contracts

1. Create a new file in `src/` for the domain (e.g., `src/analytics.ts`).
2. Define types and interfaces with JSDoc documentation.
3. Export runtime arrays for enum validation (e.g., `export const MY_VALUES = [...] as const`).
4. Re-export from `src/index.ts`.
5. Create an example JSON in `examples/`.
6. Add a validator in `test/helpers/validators.mjs`.
7. Register the example in `test/examples-validation.test.mjs`.
8. Run `pnpm --filter @indexa/contracts build && pnpm --filter @indexa/contracts test`.
9. Update `CHANGELOG.md`.
10. Bump version in `package.json` following semver.

## Modifying Existing Contracts

### Non-breaking (minor/patch)

- Adding an optional field to an interface → minor.
- Adding a new value to a union type → minor.
- Fixing a typo in JSDoc → patch.

### Breaking (major)

- Removing a field from an interface.
- Renaming a field.
- Changing a field from optional to required.
- Removing a value from a union type.
- Changing the type of an existing field.

For breaking changes:

1. Document the migration in `CHANGELOG.md`.
2. Coordinate with all consumers (backend, frontend, jobs).
3. Consider a deprecation period with `@deprecated` JSDoc tags.

## Example Files

Every contract boundary should have a corresponding example in `examples/`:

| Example                                  | Pipeline stage      |
| ---------------------------------------- | ------------------- |
| `document-discovered.json`               | Discovery           |
| `document-skipped-unsupported-type.json` | Discovery (skip)    |
| `chunk-ready.json`                       | Chunking            |
| `pipeline-job-success.json`              | Job execution       |
| `pipeline-job-failed.json`               | Job failure         |
| `ingest-request.json`                    | Ingest trigger      |
| `ingest-response.json`                   | Ingest acceptance   |
| `search-request.json`                    | Search query        |
| `search-response.json`                   | Search results      |
| `search-empty-response.json`             | Search (no results) |
| `error-response.json`                    | Error envelope      |
| `health-response.json`                   | Health probe        |
| `readiness-response.json`                | Readiness probe     |
| `dead-letter-extraction.json`            | Dead letter         |
| `audit-event-search-query-executed.json` | Audit trail         |
| `search-analytics-event.json`            | Analytics           |

## Testing

- All examples are validated against contract shapes in `test/examples-validation.test.mjs`.
- Schema snapshots live in `snapshots/` for diff detection.
- Invalid fixture tests live in `test/fixtures/invalid/` to verify rejection.
- Dependency guard tests ensure no prohibited imports exist.

## Using Examples in PR Evidence

When submitting a PR that implements a contract, include:

```markdown
## Contract Evidence

- Validates against: `examples/search-response.json`
- Schema snapshot matches: `snapshots/SearchResponse.snap.json`
- Test output: [paste test result]
```

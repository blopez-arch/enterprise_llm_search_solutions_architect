# @indexa/contracts

Shared TypeScript contracts for the Indexa Mini platform.

## Purpose

This package defines the **contractual boundary** between all Indexa Mini runtimes:

- Cloud Run API (NestJS)
- Cloud Run Jobs (ingestion, indexing workers)
- PostgreSQL schemas
- Vertex AI Vector Search
- Frontend (future)

It guarantees consistent field names, ID types, status enumerations, pagination schemas, and error envelopes across all layers.

## Rules

1. **No runtime dependencies** — this package must not import NestJS, React, Prisma, Google Cloud SDKs, or Vertex AI SDKs.
2. **Types-first** — prefer `type` and `interface` over classes. Exported values must be constants or pure functions.
3. **Branded IDs** — all domain identifiers use branded (opaque) types to prevent accidental cross-assignment.
4. **Barrel exports** — all public API goes through `src/index.ts`. Do not import from internal paths.
5. **Semver** — breaking changes bump major; new types/fields bump minor; docs/fixes bump patch.
6. **No secrets** — never include API keys, tokens, real PII, or real file IDs in source or examples.

## Structure

```
packages/contracts/
├── src/               # TypeScript source (types + runtime constants)
│   ├── index.ts       # Barrel exports (public API)
│   ├── ids.ts         # Branded ID types
│   ├── common.ts      # ApiEnvelope, ApiErrorEnvelope
│   ├── document.ts    # DocumentRecord, DocumentSource
│   ├── chunk.ts       # ChunkRecord, ChunkLocation
│   ├── pipeline.ts    # PipelineJobRun, PipelineStageTransition
│   ├── ingest.ts      # IngestRequest, IngestResponse
│   ├── search.ts      # SearchRequest, SearchResponse, SearchHit
│   ├── errors.ts      # ErrorResponse, ErrorCode
│   ├── health.ts      # HealthResponse, ReadinessResponse
│   ├── dead-letter.ts # DeadLetterRecord
│   └── ...            # status, timestamps, pagination, etc.
├── examples/          # Validated JSON fixtures per pipeline boundary
├── docs/              # Usage guides and contract rules
├── test/              # Contract validation tests
├── snapshots/         # Schema snapshots for diff detection
└── dist/              # Compiled output
```

## Scripts

```bash
pnpm --filter @indexa/contracts build       # Compile TypeScript
pnpm --filter @indexa/contracts typecheck   # Type-check without emitting
pnpm --filter @indexa/contracts test        # Run contract validation tests
pnpm --filter @indexa/contracts lint        # Lint source files
pnpm --filter @indexa/contracts clean       # Remove dist/
```

## Quick Start

```typescript
// Import types
import type {
	DocumentRecord,
	SearchResponse,
	ErrorResponse,
} from '@indexa/contracts';

// Import runtime constants
import {
	CURRENT_CONTRACT_VERSION,
	ERROR_CODES,
	SEARCH_MODES,
} from '@indexa/contracts';
```

## Documentation

| Guide                                              | Description                                       |
| -------------------------------------------------- | ------------------------------------------------- |
| [Usage — Backend](docs/usage-backend.md)           | How API/workers validate and build payloads       |
| [Usage — Frontend](docs/usage-frontend.md)         | How React/Vite consumes types and renders results |
| [Contract Guidelines](docs/contract-guidelines.md) | Rules for adding/modifying contracts              |
| [Versioning](docs/versioning.md)                   | Compatibility, breaking changes, migration        |
| [Changelog](CHANGELOG.md)                          | Version history                                   |

## Examples

JSON fixtures in `examples/` represent real pipeline boundaries:

| File                                     | Stage                        |
| ---------------------------------------- | ---------------------------- |
| `document-discovered.json`               | Drive discovery              |
| `document-skipped-unsupported-type.json` | Discovery (unsupported MIME) |
| `chunk-ready.json`                       | Chunking output              |
| `pipeline-job-success.json`              | Job succeeded                |
| `pipeline-job-failed.json`               | Job failed                   |
| `ingest-request.json`                    | Ingest trigger               |
| `ingest-response.json`                   | Ingest accepted              |
| `search-request.json`                    | Search query                 |
| `search-response.json`                   | Search with results          |
| `search-empty-response.json`             | Search zero results          |
| `error-response.json`                    | Normalized error             |
| `health-response.json`                   | Health probe                 |
| `readiness-response.json`                | Readiness probe              |
| `dead-letter-extraction.json`            | Dead letter entry            |
| `audit-event-search-query-executed.json` | Audit event                  |
| `search-analytics-event.json`            | Analytics metrics            |

All examples are validated against contract schemas by `test/examples-validation.test.mjs`.

## Adding New Contracts

1. Create a new file in `src/` for the domain.
2. Export public types/interfaces from the new file.
3. Re-export from `src/index.ts`.
4. Create an example JSON in `examples/`.
5. Add a validator and register it in tests.
6. Run `build` + `test` to verify.
7. Bump version in `package.json` and update `CHANGELOG.md`.

See [Contract Guidelines](docs/contract-guidelines.md) for full details.

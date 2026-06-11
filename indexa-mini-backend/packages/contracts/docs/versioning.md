# Versioning & Compatibility

## Version Scheme

`@indexa/contracts` follows [Semantic Versioning 2.0.0](https://semver.org/):

```
MAJOR.MINOR.PATCH
```

- **MAJOR** — incompatible changes that require consumer migration.
- **MINOR** — backwards-compatible additions.
- **PATCH** — backwards-compatible documentation/test/example fixes.

## Current Version

```
0.1.0
```

While in `0.x`, minor versions may include breaking changes. After `1.0.0`, strict semver applies.

## Runtime Version Constant

The package exports a runtime version constant:

```typescript
import {
	CURRENT_CONTRACT_VERSION,
	formatContractVersion,
} from '@indexa/contracts';

// CURRENT_CONTRACT_VERSION = { major: 0, minor: 1, patch: 0 }
// formatContractVersion(CURRENT_CONTRACT_VERSION) = "0.1.0"
```

Consumers can use this to verify compatibility at startup:

```typescript
if (CURRENT_CONTRACT_VERSION.major !== expectedMajor) {
	throw new Error('Contract version mismatch — update consumer');
}
```

## Compatibility Between Consumers

### Backend ↔ Contracts

The backend (NestJS API, Cloud Run Jobs) is the primary consumer. It imports both types and runtime values. Breaking changes in contracts require immediate backend updates.

### Frontend ↔ Contracts

The frontend imports types for response rendering. Since frontends bundle at build time, a contract update requires a frontend rebuild and redeployment.

### Jobs ↔ Contracts

Workers import types for pipeline message shapes. Breaking changes in `PipelineJobRun`, `IngestRequest`, or `DeadLetterRecord` require worker redeployment.

## Compatibility Matrix

| Contract Change    | Backend Impact              | Frontend Impact  | Jobs Impact              |
| ------------------ | --------------------------- | ---------------- | ------------------------ |
| New optional field | None (backwards-compatible) | None             | None                     |
| New required field | **Breaking** — must add     | None (read-only) | **Breaking** if produces |
| Field renamed      | **Breaking**                | **Breaking**     | **Breaking**             |
| Field removed      | **Breaking**                | **Breaking**     | **Breaking**             |
| New enum value     | Minor — validate            | Minor — render   | Minor — process          |
| Removed enum value | **Breaking**                | **Breaking**     | **Breaking**             |

## Migration Process

### For non-breaking changes (minor/patch):

1. Update `@indexa/contracts`.
2. Run `pnpm --filter @indexa/contracts build && pnpm --filter @indexa/contracts test`.
3. Consumers automatically see new types on next build.
4. No coordination required.

### For breaking changes (major):

1. **Document** the breaking change in `CHANGELOG.md` with migration instructions.
2. **Deprecate** (if possible) — add `@deprecated` JSDoc and keep old field for 1 minor version.
3. **Coordinate** — notify all consumer teams before merge.
4. **Release** — bump major version.
5. **Update consumers** — all repos must update within the same sprint.
6. **Verify** — run all consumer tests against new contracts.

## Local Development (Before Artifact Registry)

During development, `@indexa/contracts` lives in the monorepo as a workspace package:

```
indexa-mini-backend/
├── packages/
│   └── contracts/    ← @indexa/contracts
├── apps/
│   └── api/          ← consumes via workspace:*
└── jobs/
    └── ingestion/    ← consumes via workspace:*
```

Changes to contracts are immediately visible to all workspace consumers without publishing.

### Testing local changes:

```bash
# Build contracts
pnpm --filter @indexa/contracts build

# Run contract tests
pnpm --filter @indexa/contracts test

# Run consumer tests to verify compatibility
pnpm --filter @indexa/api test
pnpm --filter @indexa/ingestion test
```

## Future: Artifact Registry

When contracts move to Google Artifact Registry:

1. Package will be published as `@indexa/contracts` with proper semver tags.
2. Consumers will depend on a specific version range (e.g., `^0.1.0`).
3. CI will enforce that breaking changes bump major.
4. A compatibility test suite will run across all consumers before publish.

## Version History

See [CHANGELOG.md](../CHANGELOG.md) for detailed version history.

# Usage Guide — Backend (NestJS / Cloud Run Workers)

## Overview

`@indexa/contracts` provides the shared TypeScript types and runtime constants used by the Indexa Mini API (NestJS) and Cloud Run Jobs (ingestion, indexing workers). This guide explains how to integrate contracts into backend services.

## Installation

The package is consumed via workspace reference:

```json
// package.json of your backend service
{
	"dependencies": {
		"@indexa/contracts": "workspace:*"
	}
}
```

## Importing Types

Always import from the package root — never from internal paths:

```typescript
import type {
	DocumentRecord,
	SearchRequest,
	SearchResponse,
	ErrorResponse,
	PipelineJobRun,
	IngestRequest,
	IngestResponse,
	ReadinessResponse,
} from '@indexa/contracts';

import {
	CURRENT_CONTRACT_VERSION,
	ERROR_CODES,
	PIPELINE_JOB_TYPES,
	SEARCH_MODES,
	INGEST_MODES,
} from '@indexa/contracts';
```

## Validating Request Payloads

Use contract types as the source of truth for DTO validation. With NestJS + class-validator, map fields from the contract type:

```typescript
// src/search/dto/search-request.dto.ts
import type { SearchRequest, SearchMode } from '@indexa/contracts';
import { SEARCH_MODES } from '@indexa/contracts';
import { IsString, IsOptional, IsIn, IsInt, Min, Max } from 'class-validator';

export class SearchRequestDto implements SearchRequest {
	@IsString()
	query: string;

	@IsOptional()
	@IsIn([...SEARCH_MODES])
	searchMode?: SearchMode;

	@IsOptional()
	@IsInt()
	@Min(1)
	@Max(100)
	topK?: number;

	// ... map remaining fields
}
```

## Building Responses

Use the contract types to ensure response shapes match:

```typescript
import type { SearchResponse, SearchHit } from '@indexa/contracts';

function buildSearchResponse(
	hits: SearchHit[],
	meta: ResponseMeta,
): SearchResponse {
	return {
		hits,
		totalHits: meta.total,
		page: meta.page,
		pageSize: meta.pageSize,
		hasNextPage: meta.hasNext,
		searchMode: meta.mode,
		fromCache: meta.cached,
		traceId: meta.traceId,
		correlationId: meta.correlationId,
		latencyMs: meta.latency,
		timestamp: new Date().toISOString() as any,
	};
}
```

## Error Responses

All API errors must conform to `ErrorResponse`:

```typescript
import type {
	ErrorResponse,
	ErrorCode,
	ErrorSeverity,
} from '@indexa/contracts';

function buildErrorResponse(
	code: ErrorCode,
	message: string,
	severity: ErrorSeverity,
	traceId: string,
	correlationId: string,
): ErrorResponse {
	return {
		errorCode: code,
		message,
		traceId: traceId as any,
		correlationId: correlationId as any,
		timestamp: new Date().toISOString() as any,
		severity,
	};
}
```

## Pipeline Jobs (Workers)

Workers report progress using `PipelineJobRun`:

```typescript
import type { PipelineJobRun, PipelineJobCounters } from '@indexa/contracts';

// Update job counters as processing progresses
function updateCounters(
	counters: PipelineJobCounters,
	outcome: 'processed' | 'failed' | 'skipped',
): PipelineJobCounters {
	return {
		...counters,
		[outcome]: counters[outcome] + 1,
	};
}
```

## Readiness Checks

Implement the readiness endpoint using the contract:

```typescript
import type { ReadinessResponse, DependencyStatus } from '@indexa/contracts';
import { DEPENDENCY_NAMES } from '@indexa/contracts';

async function checkReadiness(): Promise<ReadinessResponse> {
	const checks = await Promise.all(
		DEPENDENCY_NAMES.filter((name) => name !== 'contracts') // contracts is always healthy
			.map(checkDependency),
	);

	const allHealthy = checks.every((c) => c.status === 'healthy');
	const anyUnhealthy = checks.some((c) => c.status === 'unhealthy');

	return {
		ready: !anyUnhealthy,
		status: allHealthy ? 'ready' : anyUnhealthy ? 'not_ready' : 'degraded',
		dependencies: checks,
		version: process.env.SERVICE_VERSION ?? '0.0.0',
		timestamp: new Date().toISOString() as any,
		totalCheckDurationMs: checks.reduce(
			(sum, c) => sum + (c.latencyMs ?? 0),
			0,
		),
	};
}
```

## Using Examples as Test Fixtures

Reference the examples for integration tests:

```typescript
import documentExample from '@indexa/contracts/examples/document-discovered.json';
import searchResponse from '@indexa/contracts/examples/search-response.json';

describe('Search API', () => {
	it('should return a valid SearchResponse shape', () => {
		const response = await searchService.search(testQuery);
		expect(Object.keys(response)).toEqual(Object.keys(searchResponse));
	});
});
```

## Key Rules for Backend

1. **Never modify contract types locally** — if a type is wrong, fix it in `@indexa/contracts` and bump the version.
2. **Never import from internal paths** — use `@indexa/contracts` barrel export only.
3. **Use runtime arrays for validation** — `ERROR_CODES`, `SEARCH_MODES`, etc. are exported for class-validator/Zod/Joi.
4. **Include traceId and correlationId** in every response for observability.
5. **Use contract examples** in integration tests to verify response shape compliance.

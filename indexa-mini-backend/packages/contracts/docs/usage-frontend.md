# Usage Guide — Frontend (React / Vite)

## Overview

`@indexa/contracts` provides TypeScript types that the Indexa Mini frontend uses to render search results, handle errors, and maintain type safety across the API boundary. The frontend imports types only — no runtime values are required.

## Installation

The package is consumed via workspace reference:

```json
// package.json of your frontend app
{
	"dependencies": {
		"@indexa/contracts": "workspace:*"
	}
}
```

## Importing Types

Import only the types you need:

```typescript
import type {
	SearchRequest,
	SearchResponse,
	SearchHit,
	SearchResultMetadata,
	ErrorResponse,
	ReadinessResponse,
	SearchMode,
} from '@indexa/contracts';
```

For runtime constants (e.g., to populate dropdowns):

```typescript
import { SEARCH_MODES } from '@indexa/contracts';
```

## Building a Search Request

```typescript
import type { SearchRequest } from '@indexa/contracts';

function buildSearchPayload(
	query: string,
	filters: SearchFiltersUI,
): SearchRequest {
	return {
		query,
		searchMode: 'hybrid',
		topK: 10,
		filters: {
			fiscalYear: filters.year,
			category: filters.category,
			rfc: filters.rfc || undefined,
		},
		useCache: true,
	};
}
```

## Rendering Search Results

```tsx
import type { SearchHit, SearchResponse } from '@indexa/contracts';

interface SearchResultsProps {
	response: SearchResponse;
}

function SearchResults({ response }: SearchResultsProps) {
	if (response.totalHits === 0) {
		return <EmptyState query={response.correlationId} />;
	}

	return (
		<div>
			<p>
				{response.totalHits} resultados en {response.latencyMs}ms
			</p>
			{response.hits.map((hit) => (
				<SearchHitCard key={hit.documentId} hit={hit} />
			))}
			{response.hasNextPage && <LoadMoreButton />}
		</div>
	);
}

function SearchHitCard({ hit }: { hit: SearchHit }) {
	return (
		<article>
			<h3>{hit.metadata.fileName}</h3>
			<p className="snippet">{hit.snippet}</p>
			<div className="meta">
				<span>{hit.metadata.category}</span>
				<span>{hit.metadata.periodLabel}</span>
				<span>Score: {(hit.score.finalScore * 100).toFixed(0)}%</span>
			</div>
			{hit.driveLink && (
				<a href={hit.driveLink} target="_blank" rel="noopener">
					Ver en Drive
				</a>
			)}
		</article>
	);
}
```

## Handling Errors

```typescript
import type { ErrorResponse } from '@indexa/contracts';

async function handleApiError(response: Response): Promise<ErrorResponse> {
	const error: ErrorResponse = await response.json();

	// Log for support with traceId
	console.error(`[${error.traceId}] ${error.errorCode}: ${error.message}`);

	// Show user-safe message
	showToast({
		type: error.severity === 'critical' ? 'error' : 'warning',
		message: error.message,
	});

	// Handle retry hint
	if (error.retryAfterSeconds) {
		scheduleRetry(error.retryAfterSeconds);
	}

	return error;
}
```

## Reading traceId / correlationId

Every API response includes traceability fields. Use them for support tickets and debugging:

```typescript
import type { SearchResponse } from '@indexa/contracts';

function logSearchMetrics(response: SearchResponse) {
	// Include in error reports / support tickets
	analytics.track('search_completed', {
		traceId: response.traceId,
		correlationId: response.correlationId,
		latencyMs: response.latencyMs,
		resultCount: response.totalHits,
		fromCache: response.fromCache,
	});
}
```

## Type-Safe API Client

```typescript
import type {
	SearchRequest,
	SearchResponse,
	ErrorResponse,
} from '@indexa/contracts';

class IndexaApiClient {
	private baseUrl: string;

	constructor(baseUrl: string) {
		this.baseUrl = baseUrl;
	}

	async search(request: SearchRequest): Promise<SearchResponse> {
		const res = await fetch(`${this.baseUrl}/search`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(request),
		});

		if (!res.ok) {
			const error: ErrorResponse = await res.json();
			throw new ApiError(error);
		}

		return res.json();
	}
}
```

## Key Rules for Frontend

1. **Import types only** — prefer `import type { ... }` to avoid bundling runtime code unless you need constants like `SEARCH_MODES`.
2. **Never duplicate DTOs** — use the contract types directly instead of redefining shapes.
3. **Always display traceId in error UIs** — users can share it with support for fast debugging.
4. **Use `ErrorResponse.severity`** to choose toast type (info/warning/error).
5. **Reference examples** — `examples/search-response.json` and `examples/search-empty-response.json` show the exact shapes your components should handle.

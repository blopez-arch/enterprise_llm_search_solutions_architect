import type { VertexEmbeddingClientInterface } from './vertex-embedding-client.js';
import type { NumericRestrict, Restrict } from './vector-search-client.js';
import type {
	SemanticSearchCandidate,
	SemanticSearchConfig,
	SemanticSearchFilters,
	SemanticSearchInput,
	SemanticSearchLogger,
	SemanticSearchMetadata,
	SemanticSearchResult,
	SemanticVectorNeighbor,
	SemanticVectorSearchClient,
} from './semantic-search.types.js';
import { SemanticSearchInputError } from './semantic-search.types.js';

export interface SemanticSearchDeps {
	readonly embeddingClient: VertexEmbeddingClientInterface;
	readonly vectorSearchClient: SemanticVectorSearchClient;
	readonly config: SemanticSearchConfig;
	readonly logger?: SemanticSearchLogger;
}

interface NormalizedSemanticSearchInput {
	readonly query: string;
	readonly filters: SemanticSearchFilters;
	readonly topK: number;
	readonly timeoutMs: number;
	readonly traceId?: string;
}

export interface SemanticSearchRestricts {
	readonly restricts: Restrict[];
	readonly numericRestricts: NumericRestrict[];
}

function nowMs(): number {
	return Date.now();
}

function normalizeOptionalString(
	value: string | undefined,
): string | undefined {
	const normalized = value?.trim().toLowerCase();
	return normalized && normalized.length > 0 ? normalized : undefined;
}

function fallbackResult(
	traceId: string | undefined,
	reason: string,
	startedAt: number,
	embeddingLatencyMs?: number,
	vectorSearchLatencyMs?: number,
): SemanticSearchResult {
	return {
		candidates: [],
		mode: 'semantic',
		traceId,
		embeddingLatencyMs,
		vectorSearchLatencyMs,
		totalLatencyMs: nowMs() - startedAt,
		fallback: { used: true, reason },
	};
}

async function withTimeout<T>(
	promise: Promise<T>,
	timeoutMs: number,
	label: string,
): Promise<T> {
	let timeout: ReturnType<typeof setTimeout> | undefined;
	try {
		return await Promise.race([
			promise,
			new Promise<T>((_, reject) => {
				timeout = setTimeout(
					() =>
						reject(
							new Error(
								`${label} timed out after ${timeoutMs}ms`,
							),
						),
					timeoutMs,
				);
			}),
		]);
	} finally {
		if (timeout) clearTimeout(timeout);
	}
}

export function normalizeSemanticSearchInput(
	input: SemanticSearchInput,
	config: SemanticSearchConfig,
): NormalizedSemanticSearchInput {
	const query = input.query?.trim();
	if (!query) {
		throw new SemanticSearchInputError(
			'SEMANTIC_SEARCH_EMPTY_QUERY',
			'Semantic search query cannot be empty',
			input.traceId,
		);
	}
	if (query.length < 2) {
		throw new SemanticSearchInputError(
			'SEMANTIC_SEARCH_QUERY_TOO_SHORT',
			'Semantic search query must contain at least 2 characters',
			input.traceId,
		);
	}

	const topK = input.topK ?? config.topKDefault;
	if (!Number.isInteger(topK) || topK <= 0) {
		throw new SemanticSearchInputError(
			'SEMANTIC_SEARCH_INVALID_TOP_K',
			'Semantic search topK must be a positive integer',
			input.traceId,
		);
	}
	if (topK > config.topKMax) {
		throw new SemanticSearchInputError(
			'SEMANTIC_SEARCH_INVALID_TOP_K',
			`Semantic search topK cannot exceed ${config.topKMax}`,
			input.traceId,
		);
	}

	const timeoutMs = input.timeoutMs ?? config.timeoutMs;
	if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
		throw new SemanticSearchInputError(
			'SEMANTIC_SEARCH_INVALID_TIMEOUT',
			'Semantic search timeoutMs must be a positive integer',
			input.traceId,
		);
	}

	const year = input.filters?.year;
	if (year !== undefined && (!Number.isInteger(year) || year <= 0)) {
		throw new SemanticSearchInputError(
			'SEMANTIC_SEARCH_INVALID_YEAR',
			'Semantic search year filter must be a positive integer',
			input.traceId,
		);
	}

	return {
		query,
		filters: {
			accessRoleTags: input.filters?.accessRoleTags
				?.map((tag) => normalizeOptionalString(tag))
				.filter((tag): tag is string => Boolean(tag)),
			documentType: normalizeOptionalString(input.filters?.documentType),
			year,
			period: normalizeOptionalString(input.filters?.period),
			clientId: normalizeOptionalString(input.filters?.clientId),
			rfc: normalizeOptionalString(input.filters?.rfc),
		},
		topK,
		timeoutMs,
		traceId: input.traceId,
	};
}

export function buildSemanticSearchRestricts(
	filters: SemanticSearchFilters,
): SemanticSearchRestricts {
	const restricts: Restrict[] = [];
	const numericRestricts: NumericRestrict[] = [];

	const addRestrict = (namespace: string, value: string | undefined) => {
		const normalized = normalizeOptionalString(value);
		if (normalized) restricts.push({ namespace, allowList: [normalized] });
	};

	addRestrict('clientId', filters.clientId);
	addRestrict('rfc', filters.rfc);
	addRestrict('documentType', filters.documentType);
	addRestrict('period', filters.period);

	if (filters.year !== undefined) {
		numericRestricts.push({ namespace: 'year', valueInt: filters.year });
	}

	const accessRoleTags = filters.accessRoleTags
		?.map((tag) => normalizeOptionalString(tag))
		.filter((tag): tag is string => Boolean(tag));
	if (accessRoleTags && accessRoleTags.length > 0) {
		restricts.push({
			namespace: 'accessRoleTags',
			allowList: accessRoleTags,
		});
	}

	return { restricts, numericRestricts };
}

function stringFromMetadata(
	metadata: SemanticSearchMetadata,
	key: string,
): string | undefined {
	const value = metadata[key];
	return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function scoreFromNeighbor(neighbor: SemanticVectorNeighbor): number {
	if (typeof neighbor.similarityScore === 'number')
		return neighbor.similarityScore;
	if (typeof neighbor.distance === 'number') return neighbor.distance;
	return 0;
}

export function normalizeSemanticVectorNeighbors(
	neighbors: readonly SemanticVectorNeighbor[],
	traceId?: string,
): SemanticSearchCandidate[] {
	return neighbors.map((neighbor) => {
		const metadata = neighbor.metadata ?? {};
		const chunkId =
			stringFromMetadata(metadata, 'chunkId') ?? neighbor.vectorId;
		return {
			vectorId: neighbor.vectorId,
			chunkId,
			documentId: stringFromMetadata(metadata, 'documentId') ?? null,
			driveFileId: stringFromMetadata(metadata, 'driveFileId') ?? null,
			similarityScore: scoreFromNeighbor(neighbor),
			metadata: { ...metadata, chunkId },
			traceId,
		};
	});
}

export async function semanticSearch(
	deps: SemanticSearchDeps,
	input: SemanticSearchInput,
): Promise<SemanticSearchResult> {
	const startedAt = nowMs();
	const normalized = normalizeSemanticSearchInput(input, deps.config);
	let embeddingLatencyMs: number | undefined;
	let vectorSearchLatencyMs: number | undefined;

	try {
		const embeddingStart = nowMs();
		const embeddingResponse = await withTimeout(
			deps.embeddingClient.generateEmbeddings({
				texts: [normalized.query],
				model: deps.config.modelId,
				dimensions: deps.config.embeddingDimension,
				taskType: 'RETRIEVAL_QUERY',
			}),
			normalized.timeoutMs,
			'Query embedding generation',
		);
		embeddingLatencyMs = nowMs() - embeddingStart;

		const embedding = embeddingResponse.embeddings[0];
		if (!embedding || embedding.length === 0) {
			throw new Error('Vertex AI returned an empty query embedding');
		}

		const { restricts, numericRestricts } = buildSemanticSearchRestricts(
			normalized.filters,
		);
		const vectorStart = nowMs();
		const neighbors = await withTimeout(
			deps.vectorSearchClient.findNeighbors({
				indexEndpointResourceName:
					deps.config.indexEndpointResourceName,
				deployedIndexId: deps.config.deployedIndexId,
				embedding,
				topK: normalized.topK,
				restricts: restricts.length > 0 ? restricts : undefined,
				numericRestricts:
					numericRestricts.length > 0 ? numericRestricts : undefined,
				timeoutMs: normalized.timeoutMs,
				returnFullDatapoint: true,
			}),
			normalized.timeoutMs,
			'Vertex AI Vector Search',
		);
		vectorSearchLatencyMs = nowMs() - vectorStart;

		deps.logger?.info?.('Semantic search completed', {
			traceId: normalized.traceId,
			topK: normalized.topK,
			candidateCount: neighbors.length,
			embeddingLatencyMs,
			vectorSearchLatencyMs,
			totalLatencyMs: nowMs() - startedAt,
		});

		return {
			candidates: normalizeSemanticVectorNeighbors(
				neighbors,
				normalized.traceId,
			),
			mode: 'semantic',
			traceId: normalized.traceId,
			embeddingLatencyMs,
			vectorSearchLatencyMs,
			totalLatencyMs: nowMs() - startedAt,
			fallback: { used: false },
		};
	} catch (error) {
		const reason =
			error instanceof Error
				? error.message
				: 'Unknown semantic search error';
		deps.logger?.warn?.('Semantic search fallback used', {
			traceId: normalized.traceId,
			reason,
			embeddingLatencyMs,
			vectorSearchLatencyMs,
			totalLatencyMs: nowMs() - startedAt,
		});
		return fallbackResult(
			normalized.traceId,
			reason,
			startedAt,
			embeddingLatencyMs,
			vectorSearchLatencyMs,
		);
	}
}

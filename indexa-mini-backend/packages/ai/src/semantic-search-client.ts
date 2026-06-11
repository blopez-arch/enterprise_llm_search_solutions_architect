import type {
	SemanticSearchConfig,
	SemanticSearchMetadata,
	SemanticVectorNeighbor,
	SemanticVectorSearchClient,
	SemanticVectorSearchRequest,
} from './semantic-search.types.js';
import { VectorSearchClientError } from './vector-search-client.js';

type VertexValue = {
	stringValue?: string;
	numberValue?: number;
	boolValue?: boolean;
	listValue?: { values?: VertexValue[] };
	structValue?: { fields?: Record<string, VertexValue> };
	nullValue?: unknown;
};

type VertexRestrict = {
	namespace?: string;
	allowList?: string[];
	denyList?: string[];
};

type VertexNumericRestrict = {
	namespace?: string;
	valueInt?: number | string;
	valueFloat?: number;
	valueDouble?: number;
};

function toSafeError(error: unknown): VectorSearchClientError {
	if (error instanceof VectorSearchClientError) return error;
	let message = 'Unknown Vector Search error';
	let statusCode: number | undefined;
	if (error && typeof error === 'object') {
		const err = error as { message?: unknown; code?: unknown };
		if (typeof err.message === 'string') message = err.message;
		if (typeof err.code === 'number') statusCode = err.code;
	}
	return new VectorSearchClientError(message, statusCode, false);
}

function fromVertexValue(value: VertexValue | undefined): unknown {
	if (!value) return undefined;
	if (value.stringValue !== undefined) return value.stringValue;
	if (value.numberValue !== undefined) return value.numberValue;
	if (value.boolValue !== undefined) return value.boolValue;
	if (value.listValue?.values) {
		return value.listValue.values.map((item) => fromVertexValue(item));
	}
	if (value.structValue?.fields) return fromVertexStruct(value.structValue);
	return null;
}

function fromVertexStruct(
	struct: { fields?: Record<string, VertexValue> } | undefined,
) {
	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(struct?.fields ?? {})) {
		result[key] = fromVertexValue(value);
	}
	return result;
}

function metadataFromDatapoint(
	datapoint: Record<string, unknown>,
): SemanticSearchMetadata {
	const metadata = fromVertexStruct(
		datapoint.embeddingMetadata as
			| { fields?: Record<string, VertexValue> }
			| undefined,
	) as Record<string, unknown>;

	for (const restrict of (datapoint.restricts ?? []) as VertexRestrict[]) {
		if (
			!restrict.namespace ||
			!restrict.allowList ||
			restrict.allowList.length === 0
		) {
			continue;
		}
		metadata[restrict.namespace] =
			restrict.allowList.length === 1
				? restrict.allowList[0]
				: restrict.allowList;
	}

	for (const restrict of (datapoint.numericRestricts ??
		[]) as VertexNumericRestrict[]) {
		if (!restrict.namespace) continue;
		metadata[restrict.namespace] = Number(
			restrict.valueInt ?? restrict.valueFloat ?? restrict.valueDouble,
		);
	}

	return metadata;
}

function normalizeNeighbor(
	neighbor: Record<string, unknown>,
): SemanticVectorNeighbor | null {
	const datapoint = (neighbor.datapoint ?? {}) as Record<string, unknown>;
	const vectorId =
		(typeof datapoint.datapointId === 'string' && datapoint.datapointId) ||
		(typeof neighbor.datapointId === 'string' && neighbor.datapointId) ||
		'';
	if (!vectorId) return null;

	const distance =
		typeof neighbor.distance === 'number' ? neighbor.distance : undefined;
	return {
		vectorId,
		distance,
		metadata: metadataFromDatapoint(datapoint),
	};
}

export class VertexSemanticVectorSearchClient implements SemanticVectorSearchClient {
	constructor(
		private readonly config: Pick<SemanticSearchConfig, 'location'>,
	) {}

	async findNeighbors(
		request: SemanticVectorSearchRequest,
	): Promise<SemanticVectorNeighbor[]> {
		const { MatchServiceClient } = await import('@google-cloud/aiplatform');
		const client = new MatchServiceClient({
			apiEndpoint: process.env.VECTOR_SEARCH_PUBLIC_ENDPOINT_DOMAIN,
		});

		try {
			const [response] = await client.findNeighbors(
				{
					indexEndpoint: request.indexEndpointResourceName,
					deployedIndexId: request.deployedIndexId,
					queries: [
						{
							datapoint: {
								featureVector: Array.from(request.embedding),
								restricts: request.restricts?.map(
									(restrict) => ({
										namespace: restrict.namespace,
										allowList: restrict.allowList ?? [],
										denyList: restrict.denyList ?? [],
									}),
								),
								numericRestricts: request.numericRestricts?.map(
									(restrict) => ({
										namespace: restrict.namespace,
										valueInt: restrict.valueInt,
										valueFloat: restrict.valueFloat,
										valueDouble: restrict.valueDouble,
									}),
								),
							},
							neighborCount: request.topK,
						},
					],
					returnFullDatapoint: request.returnFullDatapoint ?? true,
				},
				{ timeout: request.timeoutMs },
			);

			const nearest = response.nearestNeighbors?.[0]?.neighbors ?? [];
			return nearest
				.map((neighbor) =>
					normalizeNeighbor(neighbor as Record<string, unknown>),
				)
				.filter(
					(neighbor): neighbor is SemanticVectorNeighbor =>
						neighbor !== null,
				);
		} catch (error) {
			throw toSafeError(error);
		}
	}
}

export function createSemanticVectorSearchClient(
	config: Pick<SemanticSearchConfig, 'location'>,
): SemanticVectorSearchClient {
	return new VertexSemanticVectorSearchClient(config);
}

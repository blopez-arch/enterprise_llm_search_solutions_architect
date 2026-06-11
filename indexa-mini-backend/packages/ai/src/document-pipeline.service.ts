/**
 * Document processing pipeline orchestrator.
 * Chains: extraction → normalization → chunking.
 *
 * Each stage is independent and failure in one stage produces a partial result
 * without blocking the caller. The orchestrator does NOT persist extraction
 * (that's the caller's responsibility via ExtractionService) — it takes
 * already-extracted text and runs normalization + chunking.
 */

import {
	normalizeText,
	type NormalizationResult,
} from './normalization.service.js';
import {
	chunkDocument,
	type ChunkingConfig,
	type ChunkingResult,
} from './chunking.service.js';

// ─── Types ──────────────────────────────────────────────────────────────────────

export type PipelineStageStatus =
	| 'pending'
	| 'completed'
	| 'failed'
	| 'skipped';

export interface PipelineStageResult<T> {
	readonly status: PipelineStageStatus;
	readonly data?: T;
	readonly error?: string;
	readonly durationMs: number;
}

export interface PipelineInput {
	readonly documentId: string;
	readonly documentVersionId: string;
	readonly extractionRunId: string;
	/** Raw text from extraction stage */
	readonly rawText: string;
	/** Optional chunking config override (uses defaults if not provided) */
	readonly chunkingConfig?: ChunkingConfig;
	/** Optional rules version for normalization */
	readonly normalizationRulesVersion?: string;
	/** Document metadata for chunk enrichment */
	readonly metadata?: {
		readonly title?: string;
		readonly sourcePath?: string;
		readonly mimeType?: string;
		readonly language?: string;
	};
}

export interface PipelineResult {
	readonly documentId: string;
	readonly documentVersionId: string;
	readonly normalization: PipelineStageResult<NormalizationResult>;
	readonly chunking: PipelineStageResult<ChunkingResult>;
	readonly totalDurationMs: number;
	readonly completedStages: number;
	readonly totalStages: number;
}

// ─── Default chunking config (used when none provided) ──────────────────────────

const DEFAULT_PIPELINE_CHUNKING_CONFIG: ChunkingConfig = {
	chunkSizeTarget: 1500,
	overlapTarget: 150,
	strategy: 'semantic-boundary',
	preserveHeadings: true,
	preserveTables: true,
	chunkingRuleVersionId: 'default-v1',
};

// ─── Public API ─────────────────────────────────────────────────────────────────

/**
 * Run the full document processing pipeline: normalization → chunking.
 * Extraction is assumed to have already happened (rawText is provided).
 */
export function runPipeline(input: PipelineInput): PipelineResult {
	const pipelineStart = Date.now();
	const { documentId, documentVersionId, extractionRunId, rawText } = input;

	// Stage 1: Normalization
	const normalization = runNormalizationStage(input);

	// Stage 2: Chunking (depends on normalization success)
	let chunking: PipelineStageResult<ChunkingResult>;

	if (normalization.status === 'completed' && normalization.data) {
		chunking = runChunkingStage({
			documentId,
			documentVersionId,
			normalizedText: normalization.data.cleanedText,
			normalizedTextId: `${documentVersionId}:${normalization.data.outputHash.slice(0, 8)}`,
			chunkingConfig:
				input.chunkingConfig ?? DEFAULT_PIPELINE_CHUNKING_CONFIG,
			metadata: input.metadata,
		});
	} else {
		chunking = {
			status: 'skipped',
			durationMs: 0,
			error: 'Skipped: normalization stage did not complete successfully',
		};
	}

	const completedStages = [normalization, chunking].filter(
		(s) => s.status === 'completed',
	).length;

	return {
		documentId,
		documentVersionId,
		normalization,
		chunking,
		totalDurationMs: Date.now() - pipelineStart,
		completedStages,
		totalStages: 2,
	};
}

// ─── Internal Stage Runners ─────────────────────────────────────────────────────

function runNormalizationStage(
	input: PipelineInput,
): PipelineStageResult<NormalizationResult> {
	const start = Date.now();
	try {
		const result = normalizeText({
			documentVersionId: input.documentVersionId,
			extractionRunId: input.extractionRunId,
			rawText: input.rawText,
			rulesVersion: input.normalizationRulesVersion,
		});

		if (result.status === 'failed') {
			return {
				status: 'failed',
				data: result,
				error: 'Normalization returned failed status',
				durationMs: Date.now() - start,
			};
		}

		return {
			status: 'completed',
			data: result,
			durationMs: Date.now() - start,
		};
	} catch (err) {
		return {
			status: 'failed',
			error: err instanceof Error ? err.message : String(err),
			durationMs: Date.now() - start,
		};
	}
}

interface ChunkingStageInput {
	documentId: string;
	documentVersionId: string;
	normalizedText: string;
	normalizedTextId: string;
	chunkingConfig: ChunkingConfig;
	metadata?: PipelineInput['metadata'];
}

function runChunkingStage(
	input: ChunkingStageInput,
): PipelineStageResult<ChunkingResult> {
	const start = Date.now();
	try {
		const result = chunkDocument(
			{
				normalizedTextId: input.normalizedTextId,
				documentId: input.documentId,
				documentVersionId: input.documentVersionId,
				text: input.normalizedText,
				metadata: input.metadata
					? {
							sourcePath: input.metadata.sourcePath,
							mimeType: input.metadata.mimeType,
							documentType: input.metadata.title,
						}
					: undefined,
			},
			input.chunkingConfig,
		);

		return {
			status: 'completed',
			data: result,
			durationMs: Date.now() - start,
		};
	} catch (err) {
		return {
			status: 'failed',
			error: err instanceof Error ? err.message : String(err),
			durationMs: Date.now() - start,
		};
	}
}

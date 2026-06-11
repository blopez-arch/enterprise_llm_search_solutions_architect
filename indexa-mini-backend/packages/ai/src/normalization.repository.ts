/**
 * Normalization repository — persists NormalizationRun and NormalizedText
 * records to the database. Idempotent by inputHash per documentVersion.
 */

import type { NormalizationResult } from './normalization.service';

// ─── Minimal Prisma Interface ───────────────────────────────────────────────────

export interface NormalizationPrismaClient {
	normalizationRun: {
		findFirst(args: {
			where: { documentVersionId: string; inputHash: string };
		}): Promise<{ normalizationRunId: string } | null>;
		create(args: {
			data: {
				documentVersionId: string;
				extractionRunId: string;
				rulesVersion: string;
				status: string;
				inputHash: string;
				outputHash: string;
				charsBefore: number;
				charsAfter: number;
				warningsJson: unknown;
			};
		}): Promise<{ normalizationRunId: string }>;
	};
	normalizedText: {
		create(args: {
			data: {
				normalizationRunId: string;
				documentVersionId: string;
				contentHash: string;
				language: string;
				charCount: number;
				textRef: string;
				storageLocation: string | null;
			};
		}): Promise<{ normalizedTextId: string }>;
	};
}

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface PersistNormalizationInput {
	readonly result: NormalizationResult;
	/** Where the cleaned text is stored (e.g. GCS path or inline marker) */
	readonly storageLocation?: string;
}

export interface PersistNormalizationOutput {
	readonly normalizationRunId: string;
	readonly normalizedTextId: string;
	readonly skipped: boolean;
}

// ─── Public API ─────────────────────────────────────────────────────────────────

/**
 * Persist a normalization result. Idempotent: if a NormalizationRun with the
 * same documentVersionId + inputHash already exists, returns the existing IDs.
 */
export async function persistNormalization(
	prisma: NormalizationPrismaClient,
	input: PersistNormalizationInput,
): Promise<PersistNormalizationOutput> {
	const { result, storageLocation } = input;

	// Idempotency check
	const existing = await prisma.normalizationRun.findFirst({
		where: {
			documentVersionId: result.documentVersionId,
			inputHash: result.inputHash,
		},
	});

	if (existing) {
		return {
			normalizationRunId: existing.normalizationRunId,
			normalizedTextId: '', // already persisted
			skipped: true,
		};
	}

	// Create NormalizationRun
	const run = await prisma.normalizationRun.create({
		data: {
			documentVersionId: result.documentVersionId,
			extractionRunId: result.extractionRunId,
			rulesVersion: result.rulesVersion,
			status: result.status,
			inputHash: result.inputHash,
			outputHash: result.outputHash,
			charsBefore: result.charsBefore,
			charsAfter: result.charsAfter,
			warningsJson: result.warnings,
		},
	});

	// Create NormalizedText
	const normalizedText = await prisma.normalizedText.create({
		data: {
			normalizationRunId: run.normalizationRunId,
			documentVersionId: result.documentVersionId,
			contentHash: result.outputHash,
			language: result.language,
			charCount: result.charsAfter,
			textRef: result.outputHash.slice(0, 16),
			storageLocation: storageLocation ?? null,
		},
	});

	return {
		normalizationRunId: run.normalizationRunId,
		normalizedTextId: normalizedText.normalizedTextId,
		skipped: false,
	};
}

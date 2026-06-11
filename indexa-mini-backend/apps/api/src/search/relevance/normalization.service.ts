import { ScoreNormalizationRange } from './relevance.types';

/**
 * Pure functions for score normalization
 * Handles edge cases: empty arrays, degenerate ranges, clamping to [0, 1]
 */

/**
 * Normalize an array of scores to [0, 1] range
 * @param scores Array of numerical scores to normalize
 * @returns Object with normalized scores and the range used
 */
export function normalizeScores(scores: number[]): {
	normalized: number[];
	range: ScoreNormalizationRange;
} {
	if (!scores || scores.length === 0) {
		return {
			normalized: [],
			range: { min: 0, max: 0 },
		};
	}

	const min = Math.min(...scores);
	const max = Math.max(...scores);

	const normalized = scores.map((score) =>
		normalizeScore(score, { min, max }),
	);

	return {
		normalized,
		range: { min, max },
	};
}

/**
 * Normalize a single score using a given range
 * Handles degenerate ranges: if min === max, returns 1 for positive scores, 0 otherwise
 * @param score The score to normalize
 * @param range The min-max range to normalize against
 * @returns Normalized score in [0, 1]
 */
export function normalizeScore(
	score: number,
	range: ScoreNormalizationRange,
): number {
	const { min, max } = range;

	// Degenerate case: all scores are equal
	if (min === max) {
		// If all scores are the same and positive, normalize to 1
		if (score > 0) return 1;
		// If all scores are zero or negative, normalize to 0
		return 0;
	}

	// Standard normalization: (score - min) / (max - min)
	const normalized = (score - min) / (max - min);

	// Clamp to [0, 1] and round to 2 decimal places
	return Math.round(Math.max(0, Math.min(1, normalized)) * 100) / 100;
}

/**
 * Clamp a value to [0, 1] range with 2 decimal precision
 * @param value The value to clamp
 * @returns Clamped value
 */
export function clampScore(value: number): number {
	return Math.round(Math.max(0, Math.min(1, value)) * 100) / 100;
}

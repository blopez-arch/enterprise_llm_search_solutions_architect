import {
	clampScore,
	normalizeScore,
	normalizeScores,
} from '../normalization.service';

describe('NormalizationService', () => {
	describe('normalizeScores', () => {
		it('should normalize an array of scores to [0, 1]', () => {
			const scores = [0, 50, 100];
			const { normalized, range } = normalizeScores(scores);

			expect(normalized).toEqual([0, 0.5, 1]);
			expect(range).toEqual({ min: 0, max: 100 });
		});

		it('should handle empty array', () => {
			const { normalized, range } = normalizeScores([]);

			expect(normalized).toEqual([]);
			expect(range).toEqual({ min: 0, max: 0 });
		});

		it('should handle degenerate range (all equal)', () => {
			const scores = [5, 5, 5];
			const { normalized } = normalizeScores(scores);

			// All equal and positive → 1
			expect(normalized).toEqual([1, 1, 1]);
		});

		it('should handle degenerate range (all zero)', () => {
			const scores = [0, 0, 0];
			const { normalized } = normalizeScores(scores);

			// All zero → 0
			expect(normalized).toEqual([0, 0, 0]);
		});

		it('should round to 2 decimal places', () => {
			const scores = [0, 1, 2, 3];
			const { normalized } = normalizeScores(scores);

			expect(normalized).toEqual([0, 0.33, 0.67, 1]);
		});

		it('should handle negative scores', () => {
			const scores = [-10, 0, 10];
			const { normalized } = normalizeScores(scores);

			expect(normalized).toEqual([0, 0.5, 1]);
		});
	});

	describe('normalizeScore', () => {
		it('should normalize a single score', () => {
			const result = normalizeScore(50, { min: 0, max: 100 });
			expect(result).toBe(0.5);
		});

		it('should handle score at min', () => {
			const result = normalizeScore(0, { min: 0, max: 100 });
			expect(result).toBe(0);
		});

		it('should handle score at max', () => {
			const result = normalizeScore(100, { min: 0, max: 100 });
			expect(result).toBe(1);
		});

		it('should handle degenerate range (min === max) with positive score', () => {
			const result = normalizeScore(5, { min: 5, max: 5 });
			expect(result).toBe(1);
		});

		it('should handle degenerate range (min === max) with zero', () => {
			const result = normalizeScore(0, { min: 0, max: 0 });
			expect(result).toBe(0);
		});

		it('should clamp out-of-range values', () => {
			expect(normalizeScore(150, { min: 0, max: 100 })).toBe(1);
			expect(normalizeScore(-50, { min: 0, max: 100 })).toBe(0);
		});
	});

	describe('clampScore', () => {
		it('should clamp values to [0, 1]', () => {
			expect(clampScore(-0.5)).toBe(0);
			expect(clampScore(0.5)).toBe(0.5);
			expect(clampScore(1.5)).toBe(1);
		});

		it('should round to 2 decimal places', () => {
			expect(clampScore(0.12345)).toBe(0.12);
			expect(clampScore(0.12567)).toBe(0.13);
		});
	});
});

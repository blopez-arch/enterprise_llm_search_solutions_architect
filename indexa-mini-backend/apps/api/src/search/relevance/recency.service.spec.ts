import { Test, TestingModule } from '@nestjs/testing';
import { RecencyService } from '../recency.service';

describe('RecencyService', () => {
	let service: RecencyService;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			providers: [RecencyService],
		}).compile();

		service = module.get<RecencyService>(RecencyService);
	});

	describe('computeRecencyScore', () => {
		it('should return neutral score (0.5) if no date provided', () => {
			expect(service.computeRecencyScore(undefined)).toBe(0.5);
			expect(service.computeRecencyScore(null)).toBe(0.5);
		});

		it('should return neutral score if date is invalid', () => {
			expect(service.computeRecencyScore('invalid-date')).toBe(0.5);
			expect(service.computeRecencyScore('2024-13-45')).toBe(0.5);
		});

		it('should give high score to recent documents', () => {
			const today = new Date();
			const score = service.computeRecencyScore(today);
			expect(score).toBeGreaterThan(0.9);
			expect(score).toBeLessThanOrEqual(1);
		});

		it('should give lower score to older documents', () => {
			const today = new Date();
			const year1970 = new Date('1970-01-01');
			const recentScore = service.computeRecencyScore(today);
			const oldScore = service.computeRecencyScore(year1970);
			expect(recentScore).toBeGreaterThan(oldScore);
		});

		it('should calculate exponential decay correctly at half-life', () => {
			const today = new Date();
			const halfLifeDays = 90;
			const halfLifeDate = new Date(
				today.getTime() - halfLifeDays * 24 * 60 * 60 * 1000,
			);

			const score = service.computeRecencyScore(
				halfLifeDate,
				halfLifeDays,
			);
			// At half-life: 2^(-90/90) = 2^(-1) = 0.5
			expect(score).toBeCloseTo(0.5, 1);
		});

		it('should normalize score to [0, 1]', () => {
			const dates = [
				new Date(),
				new Date('2024-01-01'),
				new Date('2000-01-01'),
				new Date('1980-01-01'),
			];

			dates.forEach((date) => {
				const score = service.computeRecencyScore(date);
				expect(score).toBeGreaterThanOrEqual(0);
				expect(score).toBeLessThanOrEqual(1);
			});
		});

		it('should accept string dates', () => {
			const dateString = new Date().toISOString();
			const score = service.computeRecencyScore(dateString);
			expect(score).toBeGreaterThan(0.9);
		});

		it('should accept Date objects', () => {
			const date = new Date();
			const score = service.computeRecencyScore(date);
			expect(score).toBeGreaterThan(0.9);
		});

		it('should handle custom half-life', () => {
			const today = new Date();
			const daysAgo30 = new Date(
				today.getTime() - 30 * 24 * 60 * 60 * 1000,
			);

			// With 90-day half-life
			const score90 = service.computeRecencyScore(daysAgo30, 90);
			// With 30-day half-life (should decay faster)
			const score30 = service.computeRecencyScore(daysAgo30, 30);

			expect(score30).toBeLessThan(score90);
		});

		it('should decay gradually over time', () => {
			const today = new Date();
			const day30 = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
			const day90 = new Date(today.getTime() - 90 * 24 * 60 * 60 * 1000);
			const day180 = new Date(
				today.getTime() - 180 * 24 * 60 * 60 * 1000,
			);

			const score30 = service.computeRecencyScore(day30);
			const score90 = service.computeRecencyScore(day90);
			const score180 = service.computeRecencyScore(day180);

			expect(score30).toBeGreaterThan(score90);
			expect(score90).toBeGreaterThan(score180);
		});
	});
});

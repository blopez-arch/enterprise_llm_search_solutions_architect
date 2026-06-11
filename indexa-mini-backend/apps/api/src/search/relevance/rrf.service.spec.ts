import { Test, TestingModule } from '@nestjs/testing';
import { RrfService } from '../rrf.service';

describe('RrfService', () => {
	let service: RrfService;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			providers: [RrfService],
		}).compile();

		service = module.get<RrfService>(RrfService);
	});

	describe('rrfScore', () => {
		it('should return 0 if neither rank present', () => {
			const score = service.rrfScore(undefined, undefined);
			expect(score).toBe(0);
		});

		it('should calculate RRF for lexical rank only', () => {
			const score = service.rrfScore(1, undefined);
			expect(score).toBeGreaterThan(0);
			expect(score).toBeLessThanOrEqual(1);
		});

		it('should calculate RRF for semantic rank only', () => {
			const score = service.rrfScore(undefined, 1);
			expect(score).toBeGreaterThan(0);
			expect(score).toBeLessThanOrEqual(1);
		});

		it('should combine lexical and semantic ranks', () => {
			const score = service.rrfScore(1, 1);
			expect(score).toBeGreaterThan(0);
			expect(score).toBeLessThanOrEqual(1);
		});

		it('should give higher score to better ranks (lower rank numbers)', () => {
			const rank1Score = service.rrfScore(1, 1);
			const rank5Score = service.rrfScore(5, 5);
			expect(rank1Score).toBeGreaterThan(rank5Score);
		});

		it('should normalize result to [0, 1]', () => {
			const scores = [
				service.rrfScore(1, 1),
				service.rrfScore(10, 10),
				service.rrfScore(100, 100),
			];

			scores.forEach((score) => {
				expect(score).toBeGreaterThanOrEqual(0);
				expect(score).toBeLessThanOrEqual(1);
			});
		});

		it('should handle custom k parameter', () => {
			const k30 = service.rrfScore(1, 1, 30);
			const k60 = service.rrfScore(1, 1, 60);
			const k120 = service.rrfScore(1, 1, 120);

			// Different k values should produce different scores
			expect(k30).not.toEqual(k60);
			expect(k60).not.toEqual(k120);
		});

		it('should handle high rank numbers gracefully', () => {
			const score = service.rrfScore(1000, 1000);
			expect(score).toBeGreaterThanOrEqual(0);
			expect(score).toBeLessThanOrEqual(1);
		});

		it('should handle asymmetric ranks', () => {
			const score = service.rrfScore(1, 100);
			expect(score).toBeGreaterThan(0);
			expect(score).toBeLessThanOrEqual(1);
		});
	});
});

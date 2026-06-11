import { Test, TestingModule } from '@nestjs/testing';
import { SEARCH_SCORE_WEIGHTS } from '../../search.constants';
import { MetadataService } from '../metadata.service';
import { RecencyService } from '../recency.service';
import { RrfService } from '../rrf.service';
import { ScoringService } from '../scoring.service';

describe('ScoringService', () => {
	let service: ScoringService;
	let rrfService: RrfService;
	let metadataService: MetadataService;
	let recencyService: RecencyService;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			providers: [
				ScoringService,
				RrfService,
				MetadataService,
				RecencyService,
			],
		}).compile();

		service = module.get<ScoringService>(ScoringService);
		rrfService = module.get<RrfService>(RrfService);
		metadataService = module.get<MetadataService>(MetadataService);
		recencyService = module.get<RecencyService>(RecencyService);
	});

	describe('scoreAndSortCandidates', () => {
		it('should handle empty candidate array', () => {
			const result = service.scoreAndSortCandidates([]);
			expect(result).toEqual([]);
		});

		it('should score and sort candidates by finalScore DESC', () => {
			const candidates = [
				{ id: '1', lexicalScore: 10, semanticScore: 0.2 },
				{ id: '2', lexicalScore: 50, semanticScore: 0.8 },
				{ id: '3', lexicalScore: 30, semanticScore: 0.5 },
			];

			const result = service.scoreAndSortCandidates(
				candidates,
				SEARCH_SCORE_WEIGHTS,
			);

			// Should be sorted by finalScore DESC
			expect(result.length).toBe(3);
			for (let i = 0; i < result.length - 1; i++) {
				expect(result[i].scores.finalScore).toBeGreaterThanOrEqual(
					result[i + 1].scores.finalScore,
				);
			}
		});

		it('should calculate all score components', () => {
			const candidates = [
				{ id: '1', lexicalScore: 50, semanticScore: 0.5 },
			];
			const result = service.scoreAndSortCandidates(candidates);

			const scores = result[0].scores;
			expect(scores).toHaveProperty('lexicalScore');
			expect(scores).toHaveProperty('lexicalScoreNorm');
			expect(scores).toHaveProperty('semanticScore');
			expect(scores).toHaveProperty('semanticScoreNorm');
			expect(scores).toHaveProperty('metadataScore');
			expect(scores).toHaveProperty('recencyScore');
			expect(scores).toHaveProperty('rrfScore');
			expect(scores).toHaveProperty('finalScore');
		});

		it('should normalize lexical and semantic scores independently', () => {
			const candidates = [
				{ id: '1', lexicalScore: 0, semanticScore: 0 },
				{ id: '2', lexicalScore: 100, semanticScore: 1 },
			];

			const result = service.scoreAndSortCandidates(candidates);

			// Both should have normalized scores in [0, 1]
			result.forEach((candidate) => {
				expect(
					candidate.scores.lexicalScoreNorm,
				).toBeGreaterThanOrEqual(0);
				expect(candidate.scores.lexicalScoreNorm).toBeLessThanOrEqual(
					1,
				);
				expect(
					candidate.scores.semanticScoreNorm,
				).toBeGreaterThanOrEqual(0);
				expect(candidate.scores.semanticScoreNorm).toBeLessThanOrEqual(
					1,
				);
			});
		});

		it('should apply metadata scoring with filters', () => {
			const candidates = [
				{
					id: '1',
					lexicalScore: 50,
					semanticScore: 0.5,
					metadata: { rfc: 'RFC123' },
				},
			];
			const filters = { rfc: 'RFC123' };

			const result = service.scoreAndSortCandidates(
				candidates,
				SEARCH_SCORE_WEIGHTS,
				filters,
			);

			expect(result[0].scores.metadataScore).toBeGreaterThan(0);
		});

		it('should apply recency scoring with document date', () => {
			const today = new Date();
			const candidates = [
				{
					id: '1',
					lexicalScore: 50,
					semanticScore: 0.5,
					documentDate: today,
				},
			];

			const result = service.scoreAndSortCandidates(candidates);

			expect(result[0].scores.recencyScore).toBeGreaterThan(0.5); // Recent document
		});

		it('should apply RRF scoring', () => {
			const candidates = [
				{
					id: '1',
					lexicalScore: 50,
					semanticScore: 0.5,
					lexicalRank: 1,
					semanticRank: 1,
				},
			];

			const result = service.scoreAndSortCandidates(candidates);

			expect(result[0].scores.rrfScore).toBeGreaterThan(0);
		});

		it('should respect weight configuration', () => {
			const candidates = [
				{ id: '1', lexicalScore: 50, semanticScore: 0.5 },
				{ id: '2', lexicalScore: 50, semanticScore: 0.5 },
			];

			const weights = {
				semantic: 0.9, // Heavy semantic weight
				lexical: 0.05,
				metadata: 0.02,
				recency: 0.02,
				rrf: 0.01,
			};

			const result = service.scoreAndSortCandidates(candidates, weights);

			// All candidates should have finalScore
			result.forEach((candidate) => {
				expect(candidate.scores.finalScore).toBeGreaterThanOrEqual(0);
				expect(candidate.scores.finalScore).toBeLessThanOrEqual(1);
			});
		});

		it('should handle candidate with only lexical score', () => {
			const candidates = [
				{ id: '1', lexicalScore: 50, semanticScore: undefined },
			];

			const result = service.scoreAndSortCandidates(candidates);

			expect(result[0].scores.finalScore).toBeGreaterThan(0);
			expect(result[0].scores.lexicalScoreNorm).toBeGreaterThan(0);
		});

		it('should handle candidate with only semantic score', () => {
			const candidates = [
				{ id: '1', lexicalScore: undefined, semanticScore: 0.5 },
			];

			const result = service.scoreAndSortCandidates(candidates);

			expect(result[0].scores.finalScore).toBeGreaterThan(0);
			expect(result[0].scores.semanticScoreNorm).toBeGreaterThan(0);
		});

		it('should clamp final score to [0, 1]', () => {
			const candidates = [
				{ id: '1', lexicalScore: 50, semanticScore: 0.5 },
			];

			const result = service.scoreAndSortCandidates(candidates);

			result.forEach((candidate) => {
				expect(candidate.scores.finalScore).toBeGreaterThanOrEqual(0);
				expect(candidate.scores.finalScore).toBeLessThanOrEqual(1);
			});
		});

		it('should prefer candidate with all positive signals', () => {
			const today = new Date();
			const candidates = [
				{
					id: '1',
					lexicalScore: 50,
					semanticScore: 0.5,
					metadata: { rfc: 'RFC123' },
					documentDate: today,
				},
				{
					id: '2',
					lexicalScore: 50,
					semanticScore: 0.5,
					metadata: { rfc: 'DIFFERENT' },
					documentDate: new Date('2000-01-01'),
				},
			];

			const filters = { rfc: 'RFC123' };
			const result = service.scoreAndSortCandidates(
				candidates,
				SEARCH_SCORE_WEIGHTS,
				filters,
			);

			// First candidate should rank higher
			expect(result[0].id).toBe('1');
		});
	});

	describe('applyRerankBlend', () => {
		it('should blend rerank score with baseline', () => {
			const candidate = {
				id: '1',
				scores: { finalScore: 0.6 },
			};

			const result = service.applyRerankBlend(candidate, 0.8, 0.7, 0.3);

			// 0.8 * 0.7 + 0.6 * 0.3 = 0.56 + 0.18 = 0.74
			expect(result.scores.finalScore).toBe(0.74);
			expect(result.scores.rerankScore).toBe(0.8);
		});

		it('should handle candidate without scores', () => {
			const candidate = { id: '1' };

			const result = service.applyRerankBlend(candidate, 0.8, 0.7, 0.3);

			expect(result).toEqual(candidate);
		});

		it('should clamp blended score to [0, 1]', () => {
			const candidate = {
				id: '1',
				scores: { finalScore: 0.9 },
			};

			const result = service.applyRerankBlend(candidate, 1.5, 0.7, 0.3);

			expect(result.scores.finalScore).toBeLessThanOrEqual(1);
			expect(result.scores.finalScore).toBeGreaterThanOrEqual(0);
		});
	});
});

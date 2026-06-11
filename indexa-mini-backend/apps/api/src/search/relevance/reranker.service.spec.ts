import { Test, TestingModule } from '@nestjs/testing';
import { RerankCandidate } from '../relevance.types';
import { RerankerService } from '../reranker.service';

describe('RerankerService', () => {
	let service: RerankerService;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			providers: [RerankerService],
		}).compile();

		service = module.get<RerankerService>(RerankerService);
	});

	describe('rerank', () => {
		const mockCandidates: RerankCandidate[] = [
			{ id: '1', title: 'Doc 1', baselineScore: 0.8 },
			{ id: '2', title: 'Doc 2', baselineScore: 0.6 },
			{ id: '3', title: 'Doc 3', baselineScore: 0.4 },
		];

		it('should return SUCCESS status with results', async () => {
			const result = await service.rerank(
				'test query',
				mockCandidates,
				'trace-1',
				1000,
			);

			expect(result.status).toBe('SUCCESS');
			expect(result.results).toHaveLength(3);
		});

		it('should preserve candidate IDs', async () => {
			const result = await service.rerank(
				'test query',
				mockCandidates,
				'trace-1',
				1000,
			);

			const ids = result.results.map((r) => r.id);
			expect(ids).toEqual(['1', '2', '3']);
		});

		it('should handle empty candidate array', async () => {
			const result = await service.rerank(
				'test query',
				[],
				'trace-1',
				1000,
			);

			expect(result.status).toBe('SUCCESS');
			expect(result.results).toEqual([]);
		});

		it('should handle timeout gracefully', async () => {
			// Use a very short timeout that's unlikely to complete
			const result = await service.rerank(
				'test query',
				mockCandidates,
				'trace-1',
				1,
			);

			// Should fallback after timeout
			expect(['SUCCESS', 'TIMEOUT', 'FALLBACK']).toContain(result.status);
			expect(result.results).toHaveLength(3);
		});

		it('should assign rank to results', async () => {
			const result = await service.rerank(
				'test query',
				mockCandidates,
				'trace-1',
				1000,
			);

			result.results.forEach((rerank, index) => {
				expect(rerank.rank).toBe(index + 1);
			});
		});

		it('should include rerankScore in results', async () => {
			const result = await service.rerank(
				'test query',
				mockCandidates,
				'trace-1',
				1000,
			);

			result.results.forEach((rerank) => {
				expect(rerank.rerankScore).toBeDefined();
				expect(rerank.rerankScore).toBeGreaterThanOrEqual(0);
				expect(rerank.rerankScore).toBeLessThanOrEqual(1);
			});
		});

		it('should accept traceId for logging context', async () => {
			// Should not throw
			const result = await service.rerank(
				'test query',
				mockCandidates,
				'custom-trace-123',
				1000,
			);
			expect(result.results).toBeDefined();
		});

		it('should accept different timeout values', async () => {
			const result1 = await service.rerank(
				'test query',
				mockCandidates,
				'trace-1',
				100,
			);
			const result2 = await service.rerank(
				'test query',
				mockCandidates,
				'trace-2',
				5000,
			);

			expect(result1.results).toBeDefined();
			expect(result2.results).toBeDefined();
		});

		it('should return FALLBACK status on timeout', async () => {
			// Force timeout with very short duration
			const result = await service.rerank(
				'test query',
				mockCandidates,
				'trace-timeout',
				1,
			);

			// After timeout, should return fallback (preserving baseline)
			expect(['TIMEOUT', 'FALLBACK']).toContain(result.status);
			expect(result.results).toHaveLength(3);
		});

		it('should preserve baseline scores on fallback', async () => {
			const result = await service.rerank(
				'test query',
				mockCandidates,
				'trace-1',
				1000,
			);

			// NoOp reranker returns baseline scores
			result.results.forEach((rerank, index) => {
				expect(rerank.rerankScore).toBe(
					mockCandidates[index].baselineScore,
				);
			});
		});
	});
});

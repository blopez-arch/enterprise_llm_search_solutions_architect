import { Injectable, Logger } from '@nestjs/common';
import { RERANKING_ENABLED } from '../search.constants';
import { RerankCandidate, Reranker, RerankResult } from './relevance.types';

/**
 * No-op reranker (default, no reranking applied)
 */
class NoOpReranker implements Reranker {
	async rerank(params: {
		query: string;
		candidates: readonly RerankCandidate[];
		traceId: string;
		timeoutMs: number;
	}): Promise<RerankResult[]> {
		// Return candidates as-is with their baseline scores
		return params.candidates.map((candidate, index) => ({
			id: candidate.id,
			rerankScore: candidate.baselineScore,
			rank: index + 1,
			reason: 'no-op',
		}));
	}
}

/**
 * Stub Gemini reranker (future implementation)
 * Ready to integrate Gemini/Vertex, but not implemented yet
 */
class GeminiReranker implements Reranker {
	private readonly logger = new Logger(GeminiReranker.name);

	constructor(private readonly apiKey?: string) {}

	async rerank(params: {
		query: string;
		candidates: readonly RerankCandidate[];
		traceId: string;
		timeoutMs: number;
	}): Promise<RerankResult[]> {
		this.logger.debug(
			`GeminiReranker.rerank() - stub implementation (${params.candidates.length} candidates, timeout: ${params.timeoutMs}ms)`,
		);

		// Stub: return candidates as-is
		// TODO: Implement actual Gemini API call with timeout and error handling
		return params.candidates.map((candidate, index) => ({
			id: candidate.id,
			rerankScore: candidate.baselineScore,
			rank: index + 1,
			reason: 'gemini-stub',
		}));
	}
}

/**
 * Reranker service with pluggable implementations
 * PVTT-234: Optional reranking with safe fallback to baseline
 */
@Injectable()
export class RerankerService {
	private readonly logger = new Logger(RerankerService.name);
	private reranker: Reranker;

	constructor() {
		// Select reranker based on feature flag
		if (RERANKING_ENABLED) {
			// TODO: Initialize GeminiReranker with credentials
			// For now, use NoOp until Gemini integration is ready
			this.reranker = new NoOpReranker();
			this.logger.warn(
				'RERANKING_ENABLED=true but GeminiReranker not ready, using NoOp',
			);
		} else {
			this.reranker = new NoOpReranker();
		}
	}

	/**
	 * Safely rerank candidates with timeout and fallback
	 * @param query User query
	 * @param candidates Candidates to rerank
	 * @param traceId Trace ID for logging
	 * @param timeoutMs Timeout in milliseconds
	 * @returns Rerank results, or fallback if error/timeout
	 */
	async rerank(
		query: string,
		candidates: readonly RerankCandidate[],
		traceId: string,
		timeoutMs: number,
	): Promise<{
		results: RerankResult[];
		status: 'SUCCESS' | 'FALLBACK' | 'ERROR' | 'TIMEOUT';
	}> {
		try {
			// Call reranker with timeout
			const results = await Promise.race([
				this.reranker.rerank({ query, candidates, traceId, timeoutMs }),
				this.createTimeoutPromise(timeoutMs),
			]);

			return {
				results,
				status: 'SUCCESS',
			};
		} catch (error) {
			// Log error for observability
			if (error instanceof TimeoutError) {
				this.logger.warn(
					`[${traceId}] Reranker timeout after ${timeoutMs}ms, falling back to baseline`,
				);
				return {
					results: this.createFallbackResults(candidates),
					status: 'TIMEOUT',
				};
			}

			this.logger.error(
				`[${traceId}] Reranker error: ${error instanceof Error ? error.message : String(error)}`,
				error instanceof Error ? error.stack : '',
			);

			return {
				results: this.createFallbackResults(candidates),
				status: 'ERROR',
			};
		}
	}

	/**
	 * Create a promise that rejects after timeout
	 */
	private createTimeoutPromise(timeoutMs: number): Promise<never> {
		return new Promise((_, reject) => {
			setTimeout(
				() =>
					reject(
						new TimeoutError(
							`Reranker timeout after ${timeoutMs}ms`,
						),
					),
				timeoutMs,
			);
		});
	}

	/**
	 * Create fallback results (maintain baseline scores and order)
	 */
	private createFallbackResults(
		candidates: readonly RerankCandidate[],
	): RerankResult[] {
		return candidates.map((candidate, index) => ({
			id: candidate.id,
			rerankScore: candidate.baselineScore,
			rank: index + 1,
			reason: 'fallback',
		}));
	}
}

/**
 * Custom timeout error for distinction
 */
class TimeoutError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'TimeoutError';
	}
}

import { Injectable, Logger } from '@nestjs/common';
import { SEARCH_SCORE_WEIGHTS } from '../search.constants';
import { MetadataService } from './metadata.service';
import { clampScore, normalizeScores } from './normalization.service';
import { RecencyService } from './recency.service';
import {
	CandidateScores,
	ScoringWeights,
	SearchFilterContext,
} from './relevance.types';
import { RrfService } from './rrf.service';

/**
 * Central scoring orchestration service
 * PVTT-234: Hybrid scoring with RRF, metadata, recency
 * Implements: normalization, RRF, metadata scoring, recency decay, and final hybrid blend
 */
@Injectable()
export class ScoringService {
	private readonly logger = new Logger(ScoringService.name);

	constructor(
		private rrfService: RrfService,
		private metadataService: MetadataService,
		private recencyService: RecencyService,
	) {}

	/**
	 * Score and sort candidates using hybrid formula with all components
	 * @param candidates Array of candidate objects with scores
	 * @param weights Scoring weights configuration
	 * @param searchFilters Filter context for metadata scoring
	 * @returns Sorted candidates (DESC by finalScore) with enriched scores
	 */
	scoreAndSortCandidates(
		candidates: any[], // CandidateAccumulator[]
		weights: ScoringWeights = SEARCH_SCORE_WEIGHTS,
		searchFilters?: SearchFilterContext,
	): Array<any> {
		if (!candidates || candidates.length === 0) {
			return [];
		}

		// Phase 1: Extract raw scores and normalize
		const lexicalScores = candidates.map((c) => c.lexicalScore || 0);
		const semanticScores = candidates.map((c) => c.semanticScore || 0);

		const { normalized: lexicalNormalized, range: lexicalRange } =
			normalizeScores(lexicalScores);
		const { normalized: semanticNormalized, range: semanticRange } =
			normalizeScores(semanticScores);

		// Phase 2: Compute all score components for each candidate
		const scoredCandidates = candidates.map((candidate, index) => {
			// Get normalized scores
			const lexicalScoreNorm = lexicalNormalized[index] ?? 0;
			const semanticScoreNorm = semanticNormalized[index] ?? 0;

			// Metadata score: based on filters
			const metadataScore = this.metadataService.computeMetadataScore(
				candidate.metadata,
				searchFilters,
			);

			// Recency score: based on document date
			const recencyScore = this.recencyService.computeRecencyScore(
				candidate.documentDate,
			);

			// RRF score: fuse lexical and semantic ranks
			// Ranks are derived from 0-based index in the sorted array
			// Convert to 1-based for RRF: rank = index + 1
			const lexicalRank =
				candidate.lexicalRank !== undefined
					? candidate.lexicalRank
					: index + 1;
			const semanticRank =
				candidate.semanticRank !== undefined
					? candidate.semanticRank
					: index + 1;
			const rrfScore = this.rrfService.rrfScore(
				lexicalRank,
				semanticRank,
			);

			// Phase 3: Apply hybrid formula
			const finalScore = this.computeHybridScore(
				semanticScoreNorm,
				lexicalScoreNorm,
				metadataScore,
				recencyScore,
				rrfScore,
				weights,
			);

			// Build enriched candidate with score breakdown
			return {
				...candidate,
				scores: {
					lexicalScore: candidate.lexicalScore,
					lexicalScoreNorm,
					semanticScore: candidate.semanticScore,
					semanticScoreNorm,
					metadataScore,
					recencyScore,
					rrfScore,
					finalScore,
				} as CandidateScores,
			};
		});

		// Phase 4: Sort by final score (DESC)
		scoredCandidates.sort(
			(a, b) => b.scores.finalScore - a.scores.finalScore,
		);

		return scoredCandidates;
	}

	/**
	 * Compute the final hybrid score from all components
	 */
	private computeHybridScore(
		semanticScoreNorm: number,
		lexicalScoreNorm: number,
		metadataScore: number,
		recencyScore: number,
		rrfScore: number,
		weights: ScoringWeights,
	): number {
		const score =
			semanticScoreNorm * weights.semantic +
			lexicalScoreNorm * weights.lexical +
			metadataScore * weights.metadata +
			recencyScore * weights.recency +
			rrfScore * weights.rrf;

		return clampScore(score);
	}

	/**
	 * Apply reranking to a subset of candidates
	 * Combines rerank score with baseline score
	 * @param candidate The candidate to update
	 * @param rerankScore The score from reranker (0-1)
	 * @param baselineWeight Weight of baseline score vs rerank
	 * @returns Updated candidate with blended score
	 */
	applyRerankBlend(
		candidate: any,
		rerankScore: number,
		rerankerWeight: number = 0.7,
		baselineWeight: number = 0.3,
	): any {
		if (!candidate.scores) {
			return candidate;
		}

		const baselineFinal = candidate.scores.finalScore;
		const blendedScore = clampScore(
			rerankScore * rerankerWeight + baselineFinal * baselineWeight,
		);

		return {
			...candidate,
			scores: {
				...candidate.scores,
				rerankScore,
				finalScore: blendedScore,
			} as CandidateScores,
		};
	}
}

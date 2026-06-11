import { Injectable } from '@nestjs/common';
import { RRF_K } from '../search.constants';
import { clampScore } from './normalization.service';

/**
 * RRF (Reciprocal Rank Fusion) service
 * Combines lexical and semantic ranks using harmonic mean
 */
@Injectable()
export class RrfService {
	/**
	 * Calculate RRF score from lexical and/or semantic ranks
	 * Formula: 1/(k+rank) for each source, sum if both present
	 * @param lexicalRank Rank from lexical search (1-based, or undefined if not present)
	 * @param semanticRank Rank from semantic search (1-based, or undefined if not present)
	 * @param k RRF parameter (default from constant)
	 * @returns RRF score in [0, 1]
	 */
	rrfScore(
		lexicalRank?: number,
		semanticRank?: number,
		k: number = RRF_K,
	): number {
		// If neither rank present, no RRF contribution
		if (!lexicalRank && !semanticRank) {
			return 0;
		}

		// If only one rank present, use that one
		if (!lexicalRank) {
			return this.rrf(semanticRank!, k);
		}

		if (!semanticRank) {
			return this.rrf(lexicalRank, k);
		}

		// Both ranks present: sum and normalize to [0, 1]
		const combined = this.rrf(lexicalRank, k) + this.rrf(semanticRank, k);

		// Max possible is 2 (if both rank 1), so normalize by dividing by 2
		return clampScore(combined / 2);
	}

	/**
	 * Private: Calculate 1/(k + rank) and normalize to [0, 1]
	 * rank is 1-based, so rank 1 = best
	 */
	private rrf(rank: number, k: number): number {
		// Ensure rank is at least 1 to avoid division issues
		const safeRank = Math.max(1, rank);
		// Standard RRF formula: 1 / (k + rank)
		const score = 1 / (k + safeRank);
		// Normalize to [0, 1]: at rank 1, score = 1/(k+1)
		// At rank k, score = 1/(2k), at rank infinity, score -> 0
		// So normalize by max possible (rank 1): multiply by (k+1)
		return clampScore(score * (k + 1));
	}
}

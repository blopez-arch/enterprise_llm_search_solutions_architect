import { Injectable } from '@nestjs/common';
import { RECENCY_HALF_LIFE_DAYS } from '../search.constants';
import { clampScore } from './normalization.service';

/**
 * Recency scoring service
 * Evaluates document freshness using exponential decay
 * Formula: 2^(-daysOld / halfLife)
 */
@Injectable()
export class RecencyService {
	/**
	 * Compute recency score based on document date
	 * Uses exponential decay with configurable half-life
	 * @param documentDate Date when document was created/uploaded
	 * @param halfLifeDays Half-life in days (default from constant)
	 * @returns Recency score in [0, 1]
	 */
	computeRecencyScore(
		documentDate?: Date | string | null,
		halfLifeDays: number = RECENCY_HALF_LIFE_DAYS,
	): number {
		// If no date provided, return neutral score
		if (!documentDate) {
			return 0.5;
		}

		try {
			const date =
				typeof documentDate === 'string'
					? new Date(documentDate)
					: documentDate;

			// Sanity check
			if (isNaN(date.getTime())) {
				return 0.5;
			}

			// Calculate days since document date
			const now = new Date();
			const daysOld =
				(now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);

			// Exponential decay: 2^(-daysOld / halfLife)
			const score = Math.pow(2, -daysOld / halfLifeDays);

			return clampScore(score);
		} catch {
			// On any parsing error, return neutral score
			return 0.5;
		}
	}
}

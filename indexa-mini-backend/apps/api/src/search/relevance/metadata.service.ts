import { Injectable } from '@nestjs/common';
import { METADATA_MATCH_SIGNALS } from '../search.constants';
import { clampScore } from './normalization.service';
import { MetadataSignal, SearchFilterContext } from './relevance.types';

/**
 * Metadata scoring service
 * Evaluates how well candidate metadata matches search filters
 * Signals: rfc, client, year, period, documentType, businessDomain, sourcePath, mimeType
 */
@Injectable()
export class MetadataService {
	/**
	 * Compute metadata score based on filter matches
	 * Score = (number of matching signals) / (number of signals requested via filters)
	 * If no filters requested, return 0 (no penalty for missing metadata)
	 * @param candidateMetadata The metadata of the candidate
	 * @param searchFilters The filter context from user search
	 * @param signals Signals to evaluate (defaults to all)
	 * @returns Metadata score in [0, 1]
	 */
	computeMetadataScore(
		candidateMetadata?: Record<string, any>,
		searchFilters?: SearchFilterContext,
		signals: readonly MetadataSignal[] = METADATA_MATCH_SIGNALS,
	): number {
		if (!candidateMetadata || !searchFilters) {
			return 0;
		}

		let requestedCount = 0;
		let matchCount = 0;

		// Iterate through each signal
		for (const signal of signals) {
			const filterValue = (searchFilters as Record<string, any>)[signal];

			// Only count if filter was explicitly requested
			if (
				filterValue !== undefined &&
				filterValue !== null &&
				filterValue !== ''
			) {
				requestedCount++;

				// Check if candidate has matching metadata
				const candidateValue = (
					candidateMetadata as Record<string, any>
				)[signal];

				if (this.isMatch(signal, filterValue, candidateValue)) {
					matchCount++;
				}
			}
		}

		// If no filters requested, don't penalize (return 0)
		if (requestedCount === 0) {
			return 0;
		}

		// Score = matches / requested
		return clampScore(matchCount / requestedCount);
	}

	/**
	 * Check if candidate value matches filter value for given signal
	 * Exact match for strings, numeric match for numbers
	 */
	private isMatch(
		signal: MetadataSignal,
		filterValue: any,
		candidateValue: any,
	): boolean {
		// If candidate doesn't have value, no match
		if (candidateValue === undefined || candidateValue === null) {
			return false;
		}

		// Handle string comparisons (case-insensitive for some signals)
		if (
			typeof filterValue === 'string' &&
			typeof candidateValue === 'string'
		) {
			// RFC and client/razón social: case-insensitive exact match
			if (signal === 'rfc' || signal === 'client') {
				return (
					filterValue.toLowerCase() === candidateValue.toLowerCase()
				);
			}
			// Other string signals: case-sensitive exact match
			return filterValue === candidateValue;
		}

		// Numeric comparisons for year, period, etc.
		if (
			typeof filterValue === 'number' &&
			typeof candidateValue === 'number'
		) {
			return filterValue === candidateValue;
		}

		// If types don't match, try string coercion
		return (
			String(filterValue).toLowerCase() ===
			String(candidateValue).toLowerCase()
		);
	}
}

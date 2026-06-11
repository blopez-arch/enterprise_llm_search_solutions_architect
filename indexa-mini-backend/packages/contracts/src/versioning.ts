/**
 * Contract versioning for API and schema evolution.
 */

/** Semantic version string for contracts (e.g. "0.1.0"). */
export interface ContractVersion {
	readonly major: number;
	readonly minor: number;
	readonly patch: number;
}

/** Current contract package version. */
export const CURRENT_CONTRACT_VERSION: ContractVersion = {
	major: 0,
	minor: 1,
	patch: 0,
} as const;

/** Formats a ContractVersion as a semver string. */
export function formatContractVersion(v: ContractVersion): string {
	return `${v.major}.${v.minor}.${v.patch}`;
}

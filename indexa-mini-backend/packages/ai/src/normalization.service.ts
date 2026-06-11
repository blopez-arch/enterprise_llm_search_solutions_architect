/**
 * Normalization service — cleans raw extraction text, detects language,
 * and produces NormalizedText-ready output for the chunking stage.
 *
 * Pure functions, no NestJS DI, no external API calls.
 */

import { createHash } from 'node:crypto';

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface NormalizationInput {
	readonly documentVersionId: string;
	readonly extractionRunId: string;
	/** Raw text from extraction (may contain OCR artifacts, page headers, etc.) */
	readonly rawText: string;
	/** Optional rules version tag for traceability */
	readonly rulesVersion?: string;
}

export interface NormalizationResult {
	readonly documentVersionId: string;
	readonly extractionRunId: string;
	readonly rulesVersion: string;
	readonly status: 'completed' | 'failed';
	readonly cleanedText: string;
	readonly language: string;
	readonly inputHash: string;
	readonly outputHash: string;
	readonly charsBefore: number;
	readonly charsAfter: number;
	readonly warnings: NormalizationWarning[];
}

export interface NormalizationWarning {
	readonly code: string;
	readonly message: string;
}

// ─── Constants ──────────────────────────────────────────────────────────────────

const DEFAULT_RULES_VERSION = '1.0.0';

/** Common page header/footer patterns (case-insensitive) */
const PAGE_HEADER_FOOTER_PATTERNS: RegExp[] = [
	/^(?:page|página)\s*\d+\s*(?:of|de)\s*\d+\s*$/gim,
	/^(?:page|página)\s*\d+\s*$/gim,
	/^\d+\s*$/gm, // standalone page numbers on their own line
	/^[-–—]+\s*\d+\s*[-–—]+$/gm, // --- 5 --- style page numbers
];

/** Spanish high-frequency words for language detection */
const SPANISH_MARKERS = new Set([
	'de',
	'la',
	'el',
	'en',
	'que',
	'los',
	'del',
	'las',
	'un',
	'por',
	'con',
	'una',
	'su',
	'para',
	'es',
	'al',
	'lo',
	'como',
	'más',
	'pero',
	'sus',
	'le',
	'ya',
	'fue',
	'este',
	'ha',
	'sí',
	'porque',
	'esta',
	'entre',
	'cuando',
	'muy',
	'sin',
	'sobre',
	'también',
	'ser',
	'son',
	'tiene',
	'hasta',
	'desde',
	'están',
	'nos',
	'durante',
	'todos',
]);

/** English high-frequency words for language detection */
const ENGLISH_MARKERS = new Set([
	'the',
	'of',
	'and',
	'to',
	'in',
	'is',
	'that',
	'it',
	'for',
	'was',
	'on',
	'are',
	'with',
	'as',
	'his',
	'they',
	'be',
	'at',
	'have',
	'from',
	'or',
	'had',
	'by',
	'not',
	'but',
	'what',
	'all',
	'were',
	'when',
	'we',
	'there',
	'can',
	'an',
	'which',
	'their',
	'if',
	'would',
	'about',
	'will',
	'been',
	'this',
	'who',
	'has',
	'than',
	'its',
	'could',
	'other',
]);

// ─── Public API ─────────────────────────────────────────────────────────────────

/**
 * Normalize raw extraction text: clean artifacts, detect language, compute hashes.
 */
export function normalizeText(input: NormalizationInput): NormalizationResult {
	const { rawText, documentVersionId, extractionRunId } = input;
	const rulesVersion = input.rulesVersion ?? DEFAULT_RULES_VERSION;
	const warnings: NormalizationWarning[] = [];

	const charsBefore = rawText.length;
	const inputHash = computeHash(rawText);

	if (charsBefore === 0) {
		return {
			documentVersionId,
			extractionRunId,
			rulesVersion,
			status: 'completed',
			cleanedText: '',
			language: 'unknown',
			inputHash,
			outputHash: inputHash,
			charsBefore: 0,
			charsAfter: 0,
			warnings: [{ code: 'EMPTY_INPUT', message: 'Raw text is empty' }],
		};
	}

	let text = rawText;

	// Step 1: Fix encoding artifacts
	text = fixEncodingArtifacts(text);

	// Step 2: Remove page headers/footers
	const beforeHeaders = text.length;
	text = removePageHeadersFooters(text);
	if (text.length < beforeHeaders) {
		warnings.push({
			code: 'HEADERS_REMOVED',
			message: `Removed ${beforeHeaders - text.length} chars of page headers/footers`,
		});
	}

	// Step 3: Normalize whitespace
	text = normalizeWhitespace(text);

	// Step 4: Remove OCR artifacts (common noise patterns)
	text = removeOcrArtifacts(text);

	// Step 5: Detect language
	const language = detectLanguage(text);

	const charsAfter = text.length;
	const outputHash = computeHash(text);

	if (charsAfter < charsBefore * 0.1 && charsBefore > 100) {
		warnings.push({
			code: 'EXCESSIVE_REDUCTION',
			message: `Text reduced by >90% (${charsBefore} → ${charsAfter} chars)`,
		});
	}

	return {
		documentVersionId,
		extractionRunId,
		rulesVersion,
		status: 'completed',
		cleanedText: text,
		language,
		inputHash,
		outputHash,
		charsBefore,
		charsAfter,
		warnings,
	};
}

/**
 * Compute SHA-256 hash of text content.
 */
export function computeHash(text: string): string {
	return createHash('sha256').update(text, 'utf8').digest('hex');
}

/**
 * Detect language from text using word-frequency heuristic.
 * Returns 'es', 'en', or 'unknown'.
 */
export function detectLanguage(text: string): string {
	const words = text
		.toLowerCase()
		.replace(/[^\p{L}\s]/gu, '')
		.split(/\s+/)
		.filter((w) => w.length >= 2);

	if (words.length < 10) return 'unknown';

	// Sample first 500 words for efficiency
	const sample = words.slice(0, 500);
	let esScore = 0;
	let enScore = 0;

	for (const word of sample) {
		if (SPANISH_MARKERS.has(word)) esScore++;
		if (ENGLISH_MARKERS.has(word)) enScore++;
	}

	const total = sample.length;
	const esRatio = esScore / total;
	const enRatio = enScore / total;

	// Require at least 5% marker presence
	if (esRatio < 0.05 && enRatio < 0.05) return 'unknown';
	if (esRatio > enRatio * 1.2) return 'es';
	if (enRatio > esRatio * 1.2) return 'en';
	// If very close, prefer Spanish (common in this system's domain)
	return esRatio >= enRatio ? 'es' : 'en';
}

// ─── Internal Helpers ───────────────────────────────────────────────────────────

function fixEncodingArtifacts(text: string): string {
	return text
		.replace(/\uFFFD/g, '') // replacement characters
		.replace(/\u0000/g, '') // null bytes
		.replace(/\r\n/g, '\n') // normalize line endings
		.replace(/\r/g, '\n');
}

function removePageHeadersFooters(text: string): string {
	let result = text;
	for (const pattern of PAGE_HEADER_FOOTER_PATTERNS) {
		// Reset lastIndex for global patterns
		pattern.lastIndex = 0;
		result = result.replace(pattern, '');
	}
	return result;
}

function normalizeWhitespace(text: string): string {
	return text
		.replace(/[ \t]+/g, ' ') // collapse horizontal whitespace
		.replace(/\n{3,}/g, '\n\n') // max 2 consecutive newlines
		.replace(/^ +| +$/gm, '') // trim leading/trailing spaces per line
		.trim();
}

function removeOcrArtifacts(text: string): string {
	return text
		.replace(/[|]{2,}/g, '') // repeated pipe chars (table remnants)
		.replace(/[_]{5,}/g, '') // long underscores (form lines)
		.replace(/[.]{5,}/g, '…') // long dots (table of contents leaders)
		.replace(/\n{3,}/g, '\n\n'); // re-collapse after removals
}

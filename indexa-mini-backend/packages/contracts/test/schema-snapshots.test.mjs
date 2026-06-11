import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const snapshotsDir = resolve(__dirname, '..', 'snapshots');

// Import valid fixtures to use as canonical shapes
import { validDocumentDiscovered } from './fixtures/valid/document.fixture.mjs';
import { validChunkReadyForEmbedding } from './fixtures/valid/chunk.fixture.mjs';
import { validPipelineJobSuccess, validStageTransition } from './fixtures/valid/pipeline.fixture.mjs';
import { validSearchRequest, validSearchResponse } from './fixtures/valid/search.fixture.mjs';
import { validErrorValidation } from './fixtures/valid/error.fixture.mjs';
import { validHealthResponse, validReadinessReady } from './fixtures/valid/health.fixture.mjs';
import { validDeadLetterExtraction } from './fixtures/valid/dead-letter.fixture.mjs';

/**
 * Generate a shape descriptor from an object — captures field names and types recursively.
 * This is NOT the value; it's the structure signature.
 */
function extractShape(obj, depth = 0) {
	if (depth > 5) return typeof obj;
	if (obj === null) return 'null';
	if (Array.isArray(obj)) {
		if (obj.length === 0) return 'array<empty>';
		return `array<${extractShape(obj[0], depth + 1)}>`;
	}
	if (typeof obj === 'object') {
		const shape = {};
		for (const key of Object.keys(obj).sort()) {
			shape[key] = extractShape(obj[key], depth + 1);
		}
		return shape;
	}
	return typeof obj;
}

/**
 * Compare current shape against stored snapshot.
 * Returns null if no diff, or a description of the changes.
 */
function compareShapes(current, stored, path = '') {
	const diffs = [];

	if (typeof current !== typeof stored) {
		diffs.push(`${path || 'root'}: type changed from ${JSON.stringify(stored)} to ${JSON.stringify(current)}`);
		return diffs;
	}

	if (typeof current === 'string') {
		if (current !== stored) {
			diffs.push(`${path || 'root'}: changed from "${stored}" to "${current}"`);
		}
		return diffs;
	}

	if (typeof current === 'object' && current !== null) {
		const currentKeys = Object.keys(current).sort();
		const storedKeys = Object.keys(stored || {}).sort();

		for (const key of currentKeys) {
			if (!storedKeys.includes(key)) {
				diffs.push(`${path ? path + '.' : ''}${key}: field added`);
			}
		}
		for (const key of storedKeys) {
			if (!currentKeys.includes(key)) {
				diffs.push(`${path ? path + '.' : ''}${key}: field removed (BREAKING)`);
			}
		}
		for (const key of currentKeys) {
			if (storedKeys.includes(key)) {
				diffs.push(...compareShapes(current[key], stored[key], path ? `${path}.${key}` : key));
			}
		}
	}

	return diffs;
}

// Ensure snapshots directory exists
if (!existsSync(snapshotsDir)) {
	mkdirSync(snapshotsDir, { recursive: true });
}

const schemas = [
	{ name: 'DocumentRecord', fixture: validDocumentDiscovered },
	{ name: 'ChunkRecord', fixture: validChunkReadyForEmbedding },
	{ name: 'PipelineJobRun', fixture: validPipelineJobSuccess },
	{ name: 'PipelineStageTransition', fixture: validStageTransition },
	{ name: 'SearchRequest', fixture: validSearchRequest },
	{ name: 'SearchResponse', fixture: validSearchResponse },
	{ name: 'ErrorResponse', fixture: validErrorValidation },
	{ name: 'HealthResponse', fixture: validHealthResponse },
	{ name: 'ReadinessResponse', fixture: validReadinessReady },
	{ name: 'DeadLetterRecord', fixture: validDeadLetterExtraction },
];

describe('Schema snapshot tests', () => {
	for (const { name, fixture } of schemas) {
		it(`${name} shape matches snapshot`, () => {
			const currentShape = extractShape(fixture);
			const snapshotPath = resolve(snapshotsDir, `${name}.snap.json`);

			if (!existsSync(snapshotPath)) {
				// First run — create snapshot
				writeFileSync(snapshotPath, JSON.stringify(currentShape, null, '\t') + '\n', 'utf-8');
				assert.ok(true, `Snapshot created for ${name}`);
				return;
			}

			const storedShape = JSON.parse(readFileSync(snapshotPath, 'utf-8'));
			const diffs = compareShapes(currentShape, storedShape);

			if (diffs.length > 0) {
				assert.fail(
					`Schema change detected for ${name}:\n` +
					diffs.map(d => `  - ${d}`).join('\n') +
					'\n\nIf this is intentional, delete the snapshot and re-run to update.'
				);
			}
		});
	}

	it('all snapshots are JSON-parseable', () => {
		if (!existsSync(snapshotsDir)) return;
		const files = readdirSync(snapshotsDir).filter(f => f.endsWith('.snap.json'));
		for (const file of files) {
			const content = readFileSync(resolve(snapshotsDir, file), 'utf-8');
			assert.doesNotThrow(() => JSON.parse(content), `${file} is not valid JSON`);
		}
	});
});

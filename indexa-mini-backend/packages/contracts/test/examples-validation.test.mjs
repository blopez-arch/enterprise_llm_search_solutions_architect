import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
validateDocumentRecord,
validateChunkRecord,
validatePipelineJobRun,
validateSearchRequest,
validateSearchResponse,
validateErrorResponse,
validateHealthResponse,
validateReadinessResponse,
validateDeadLetterRecord,
validateIngestRequest,
validateIngestResponse,
validatePipelineAuditEvent,
validateResultInteractionEvent,
validateFeedbackSubmittedEvent,
} from './helpers/validators.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const examplesDir = resolve(__dirname, '..', 'examples');
const contracts = await import('../dist/index.js');

/** Map example file names to their validator. */
const EXAMPLE_VALIDATORS = {
'document-discovered.json': (data) => validateDocumentRecord(data, contracts),
'document-skipped-unsupported-type.json': (data) => validateDocumentRecord(data, contracts),
'chunk-ready.json': (data) => validateChunkRecord(data, contracts),
'pipeline-job-success.json': (data) => validatePipelineJobRun(data, contracts),
'pipeline-job-failed.json': (data) => validatePipelineJobRun(data, contracts),
'ingest-request.json': (data) => validateIngestRequest(data, contracts),
'ingest-response.json': (data) => validateIngestResponse(data),
'search-request.json': (data) => validateSearchRequest(data, contracts),
'search-response.json': (data) => validateSearchResponse(data, contracts),
'search-empty-response.json': (data) => validateSearchResponse(data, contracts),
'error-response.json': (data) => validateErrorResponse(data, contracts),
'health-response.json': (data) => validateHealthResponse(data),
'readiness-response.json': (data) => validateReadinessResponse(data, contracts),
'dead-letter-extraction.json': (data) => validateDeadLetterRecord(data, contracts),
'audit-event-pipeline-job-started.json': (data) => validatePipelineAuditEvent(data, contracts),
'audit-event-result-opened.json': (data) => validateResultInteractionEvent(data, contracts),
'feedback-submitted-event.json': (data) => validateFeedbackSubmittedEvent(data, contracts),
};

describe('Examples validation tests', () => {
it('examples/ directory exists', () => {
assert.ok(existsSync(examplesDir), 'examples/ directory must exist');
});

it('all example files are valid JSON', () => {
const files = readdirSync(examplesDir).filter(f => f.endsWith('.json'));
assert.ok(files.length > 0, 'examples/ must contain at least one JSON file');

for (const file of files) {
const content = readFileSync(resolve(examplesDir, file), 'utf-8');
assert.doesNotThrow(
() => JSON.parse(content),
`${file} is not valid JSON`,
);
}
});

it('each example file passes its contract validation', () => {
const files = readdirSync(examplesDir).filter(f => f.endsWith('.json'));

for (const file of files) {
const validator = EXAMPLE_VALIDATORS[file];
if (!validator) {
// File exists but no validator — not a failure, just skip
continue;
}

const content = readFileSync(resolve(examplesDir, file), 'utf-8');
const data = JSON.parse(content);
const result = validator(data);
assert.ok(result.valid, `${file} failed validation: ${result.errors.join(', ')}`);
}
});

it('all expected example files exist', () => {
const expectedFiles = Object.keys(EXAMPLE_VALIDATORS);
const actualFiles = readdirSync(examplesDir).filter(f => f.endsWith('.json'));

for (const expected of expectedFiles) {
assert.ok(
actualFiles.includes(expected),
`Missing expected example file: ${expected}`,
);
}
});
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, '..');

describe('@indexa/contracts smoke tests', () => {
	it('exports all expected public symbols', async () => {
		const contracts = await import('../dist/index.js');

		// Constants & functions
		assert.ok(contracts.INDEXA_CONTRACTS_PACKAGE, 'INDEXA_CONTRACTS_PACKAGE exported');
		assert.ok(contracts.CURRENT_CONTRACT_VERSION, 'CURRENT_CONTRACT_VERSION exported');
		assert.equal(typeof contracts.formatContractVersion, 'function', 'formatContractVersion is a function');

		// Verify version format
		const version = contracts.formatContractVersion(contracts.CURRENT_CONTRACT_VERSION);
		assert.match(version, /^\d+\.\d+\.\d+$/, 'version is semver format');
	});

	it('package.json has no prohibited dependencies', () => {
		const pkgJson = JSON.parse(readFileSync(resolve(pkgRoot, 'package.json'), 'utf-8'));
		const prohibited = [
			'@nestjs/',
			'react',
			'@prisma/',
			'prisma',
			'@google-cloud/',
			'@google/generative-ai',
			'@langchain/',
		];

		const allDeps = {
			...pkgJson.dependencies,
			...pkgJson.devDependencies,
			...pkgJson.peerDependencies,
		};

		for (const dep of Object.keys(allDeps || {})) {
			for (const prefix of prohibited) {
				assert.ok(
					!dep.startsWith(prefix),
					`Prohibited dependency found: ${dep} (matches ${prefix})`,
				);
			}
		}
	});

	it('dist/index.js does not require prohibited packages', () => {
		const indexJs = readFileSync(resolve(pkgRoot, 'dist/index.js'), 'utf-8');
		const prohibited = ['@nestjs', 'react', 'prisma', '@google-cloud', '@langchain'];

		for (const pkg of prohibited) {
			assert.ok(
				!indexJs.includes(`require("${pkg}`),
				`dist/index.js must not require ${pkg}`,
			);
		}
	});

	it('INDEXA_CONTRACTS_PACKAGE matches package.json name', () => {
		const pkgJson = JSON.parse(readFileSync(resolve(pkgRoot, 'package.json'), 'utf-8'));
		return import('../dist/index.js').then((contracts) => {
			assert.equal(contracts.INDEXA_CONTRACTS_PACKAGE, pkgJson.name);
		});
	});

	it('exports pipeline status arrays with correct values', async () => {
		const contracts = await import('../dist/index.js');

		// Document processing statuses
		assert.ok(Array.isArray(contracts.DOCUMENT_PROCESSING_STATUSES), 'DOCUMENT_PROCESSING_STATUSES is array');
		assert.ok(contracts.DOCUMENT_PROCESSING_STATUSES.includes('DISCOVERED'));
		assert.ok(contracts.DOCUMENT_PROCESSING_STATUSES.includes('INDEXED'));
		assert.ok(contracts.DOCUMENT_PROCESSING_STATUSES.includes('STALE'));
		assert.equal(contracts.DOCUMENT_PROCESSING_STATUSES.length, 19);

		// Pipeline job statuses
		assert.ok(Array.isArray(contracts.PIPELINE_JOB_STATUSES), 'PIPELINE_JOB_STATUSES is array');
		assert.ok(contracts.PIPELINE_JOB_STATUSES.includes('QUEUED'));
		assert.ok(contracts.PIPELINE_JOB_STATUSES.includes('RUNNING'));
		assert.ok(contracts.PIPELINE_JOB_STATUSES.includes('DEAD_LETTERED'));
		assert.equal(contracts.PIPELINE_JOB_STATUSES.length, 7);

		// Embedding cache statuses
		assert.ok(Array.isArray(contracts.EMBEDDING_CACHE_STATUSES), 'EMBEDDING_CACHE_STATUSES is array');
		assert.ok(contracts.EMBEDDING_CACHE_STATUSES.includes('VALID'));
		assert.ok(contracts.EMBEDDING_CACHE_STATUSES.includes('INVALIDATED'));
		assert.equal(contracts.EMBEDDING_CACHE_STATUSES.length, 4);

		// Vector index entry statuses
		assert.ok(Array.isArray(contracts.VECTOR_INDEX_ENTRY_STATUSES), 'VECTOR_INDEX_ENTRY_STATUSES is array');
		assert.ok(contracts.VECTOR_INDEX_ENTRY_STATUSES.includes('ACTIVE'));
		assert.ok(contracts.VECTOR_INDEX_ENTRY_STATUSES.includes('INDEXING_FAILED'));
		assert.equal(contracts.VECTOR_INDEX_ENTRY_STATUSES.length, 4);
	});

	it('exports pipeline job types and integration sources', async () => {
		const contracts = await import('../dist/index.js');

		// Pipeline job types
		assert.ok(Array.isArray(contracts.PIPELINE_JOB_TYPES), 'PIPELINE_JOB_TYPES is array');
		assert.ok(contracts.PIPELINE_JOB_TYPES.includes('discovery'));
		assert.ok(contracts.PIPELINE_JOB_TYPES.includes('extraction'));
		assert.ok(contracts.PIPELINE_JOB_TYPES.includes('embedding'));
		assert.equal(contracts.PIPELINE_JOB_TYPES.length, 7);

		// Integration sources
		assert.ok(Array.isArray(contracts.INTEGRATION_SOURCES), 'INTEGRATION_SOURCES is array');
		assert.ok(contracts.INTEGRATION_SOURCES.includes('google_drive'));
		assert.ok(contracts.INTEGRATION_SOURCES.includes('vertex_embeddings'));
		assert.ok(contracts.INTEGRATION_SOURCES.includes('postgresql'));
		assert.equal(contracts.INTEGRATION_SOURCES.length, 9);
	});

	it('exports ingest mode values', async () => {
		const contracts = await import('../dist/index.js');

		assert.ok(Array.isArray(contracts.INGEST_MODES), 'INGEST_MODES is array');
		assert.ok(contracts.INGEST_MODES.includes('full'));
		assert.ok(contracts.INGEST_MODES.includes('dry_run'));
		assert.ok(contracts.INGEST_MODES.includes('reindex'));
		assert.equal(contracts.INGEST_MODES.length, 5);
	});

	it('exports retry decision actions and schedules', async () => {
		const contracts = await import('../dist/index.js');

		// Retry schedules
		assert.ok(Array.isArray(contracts.RETRY_SCHEDULES), 'RETRY_SCHEDULES is array');
		assert.ok(contracts.RETRY_SCHEDULES.includes('exponential_backoff'));
		assert.ok(contracts.RETRY_SCHEDULES.includes('immediate'));
		assert.equal(contracts.RETRY_SCHEDULES.length, 4);

		// Retry decision actions
		assert.ok(Array.isArray(contracts.RETRY_DECISION_ACTIONS), 'RETRY_DECISION_ACTIONS is array');
		assert.ok(contracts.RETRY_DECISION_ACTIONS.includes('retry'));
		assert.ok(contracts.RETRY_DECISION_ACTIONS.includes('dead_letter'));
		assert.ok(contracts.RETRY_DECISION_ACTIONS.includes('manual_review'));
		assert.equal(contracts.RETRY_DECISION_ACTIONS.length, 7);
	});

	it('exports dead-letter classification values', async () => {
		const contracts = await import('../dist/index.js');

		// Severities
		assert.ok(Array.isArray(contracts.DEAD_LETTER_SEVERITIES), 'DEAD_LETTER_SEVERITIES is array');
		assert.ok(contracts.DEAD_LETTER_SEVERITIES.includes('CRITICAL'));
		assert.equal(contracts.DEAD_LETTER_SEVERITIES.length, 4);

		// Next actions
		assert.ok(Array.isArray(contracts.DEAD_LETTER_NEXT_ACTIONS), 'DEAD_LETTER_NEXT_ACTIONS is array');
		assert.ok(contracts.DEAD_LETTER_NEXT_ACTIONS.includes('MANUAL_REVIEW'));
		assert.ok(contracts.DEAD_LETTER_NEXT_ACTIONS.includes('FIX_INFRA'));
		assert.equal(contracts.DEAD_LETTER_NEXT_ACTIONS.length, 6);

		// Entity types
		assert.ok(Array.isArray(contracts.DEAD_LETTER_ENTITY_TYPES), 'DEAD_LETTER_ENTITY_TYPES is array');
		assert.ok(contracts.DEAD_LETTER_ENTITY_TYPES.includes('DOCUMENT'));
		assert.ok(contracts.DEAD_LETTER_ENTITY_TYPES.includes('CHUNK'));
		assert.equal(contracts.DEAD_LETTER_ENTITY_TYPES.length, 5);
	});

	it('exports invalidation reason and scope values', async () => {
		const contracts = await import('../dist/index.js');

		// Invalidation reasons
		assert.ok(Array.isArray(contracts.INVALIDATION_REASONS), 'INVALIDATION_REASONS is array');
		assert.ok(contracts.INVALIDATION_REASONS.includes('checksum_changed'));
		assert.ok(contracts.INVALIDATION_REASONS.includes('deleted_from_source'));
		assert.ok(contracts.INVALIDATION_REASONS.includes('embedding_model_changed'));
		assert.equal(contracts.INVALIDATION_REASONS.length, 7);

		// Invalidation scopes
		assert.ok(Array.isArray(contracts.INVALIDATION_SCOPES), 'INVALIDATION_SCOPES is array');
		assert.ok(contracts.INVALIDATION_SCOPES.includes('document'));
		assert.ok(contracts.INVALIDATION_SCOPES.includes('embedding'));
		assert.equal(contracts.INVALIDATION_SCOPES.length, 4);
	});

	it('rejects non-official status values at runtime', async () => {
		const contracts = await import('../dist/index.js');

		// These should NOT be in the arrays
		assert.ok(!contracts.DOCUMENT_PROCESSING_STATUSES.includes('INVALID_STATUS'));
		assert.ok(!contracts.PIPELINE_JOB_STATUSES.includes('UNKNOWN'));
		assert.ok(!contracts.INTEGRATION_SOURCES.includes('aws_s3'));
		assert.ok(!contracts.INVALIDATION_REASONS.includes('random_reason'));
	});

	it('exports error codes and severities', async () => {
		const contracts = await import('../dist/index.js');

		assert.ok(Array.isArray(contracts.ERROR_CODES), 'ERROR_CODES is array');
		assert.ok(contracts.ERROR_CODES.includes('VALIDATION_ERROR'));
		assert.ok(contracts.ERROR_CODES.includes('SEARCH_TIMEOUT'));
		assert.ok(contracts.ERROR_CODES.includes('INTERNAL_ERROR'));
		assert.equal(contracts.ERROR_CODES.length, 16);

		assert.ok(Array.isArray(contracts.ERROR_SEVERITIES), 'ERROR_SEVERITIES is array');
		assert.ok(contracts.ERROR_SEVERITIES.includes('critical'));
		assert.equal(contracts.ERROR_SEVERITIES.length, 4);
	});

	it('exports search mode values', async () => {
		const contracts = await import('../dist/index.js');

		assert.ok(Array.isArray(contracts.SEARCH_MODES), 'SEARCH_MODES is array');
		assert.ok(contracts.SEARCH_MODES.includes('semantic'));
		assert.ok(contracts.SEARCH_MODES.includes('lexical'));
		assert.ok(contracts.SEARCH_MODES.includes('hybrid'));
		assert.ok(contracts.SEARCH_MODES.includes('hybrid_reranked'));
		assert.ok(contracts.SEARCH_MODES.includes('fallback'));
		assert.equal(contracts.SEARCH_MODES.length, 5);
	});

	it('exports dependency names and health states', async () => {
		const contracts = await import('../dist/index.js');

		assert.ok(Array.isArray(contracts.DEPENDENCY_NAMES), 'DEPENDENCY_NAMES is array');
		assert.ok(contracts.DEPENDENCY_NAMES.includes('postgresql'));
		assert.ok(contracts.DEPENDENCY_NAMES.includes('vertex_vector_search'));
		assert.ok(contracts.DEPENDENCY_NAMES.includes('contracts'));
		assert.equal(contracts.DEPENDENCY_NAMES.length, 9);

		assert.ok(Array.isArray(contracts.DEPENDENCY_HEALTH_STATES), 'DEPENDENCY_HEALTH_STATES is array');
		assert.ok(contracts.DEPENDENCY_HEALTH_STATES.includes('healthy'));
		assert.ok(contracts.DEPENDENCY_HEALTH_STATES.includes('degraded'));
		assert.equal(contracts.DEPENDENCY_HEALTH_STATES.length, 4);
	});

	it('exports pipeline stage names for runtime observability', async () => {
		const contracts = await import('../dist/index.js');

		assert.ok(Array.isArray(contracts.PIPELINE_STAGE_NAMES), 'PIPELINE_STAGE_NAMES is array');
		assert.ok(contracts.PIPELINE_STAGE_NAMES.includes('query_normalization'));
		assert.ok(contracts.PIPELINE_STAGE_NAMES.includes('semantic_retrieval'));
		assert.ok(contracts.PIPELINE_STAGE_NAMES.includes('reranking'));
		assert.ok(contracts.PIPELINE_STAGE_NAMES.includes('audit_event'));
		assert.equal(contracts.PIPELINE_STAGE_NAMES.length, 12);
	});
});

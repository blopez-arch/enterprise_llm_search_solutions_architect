#!/usr/bin/env node

/**
 * Search evaluation runner for Indexa Mini.
 *
 * It executes a controlled set of search queries against POST /search,
 * saves every request/response as JSON, and generates CSV/Markdown tables
 * for the final project evidence.
 *
 * Usage:
 *   INDEXA_BASE_URL=http://localhost:3000 \
 *   INDEXA_SID='your-session-cookie-value' \
 *   node scripts/search-eval.mjs
 *
 * Optional:
 *   SOURCE_DRIVE_ID=0AJz8qxz4CqI6Uk9PVA \
 *   SEARCH_MODES=lexical,semantic,hybrid \
 *   SEARCH_LIMIT=5 \
 *   node scripts/search-eval.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

const BASE_URL = process.env.INDEXA_BASE_URL ?? 'http://localhost:3000';
const INDEXA_SID = process.env.INDEXA_SID ?? '';
const SOURCE_DRIVE_ID =
	process.env.SOURCE_DRIVE_ID ?? 'a754000f-16ab-4451-b6c9-42e7c70a32c2';
const SEARCH_LIMIT = Number(process.env.SEARCH_LIMIT ?? 5);
const SEARCH_MODES = (process.env.SEARCH_MODES ?? 'lexical,semantic,hybrid')
	.split(',')
	.map((mode) => mode.trim())
	.filter(Boolean);

if (!INDEXA_SID) {
	console.error(
		'ERROR: Missing INDEXA_SID. Log in first and copy the indexa_sid cookie value.',
	);
	process.exit(1);
}

const now = new Date();
const runId = now.toISOString().replaceAll(':', '-').replaceAll('.', '-');

const outputDir = path.join(process.cwd(), 'eval-runs', runId);

const queries = [
	{
		id: 'q01-dania',
		query: 'Dania Montserrat',
		expectedDocuments: ['CV_Dania_Montserrat (2).pdf'],
		tags: ['cv', 'persona'],
	},
	{
		id: 'q02-practicante-sistemas',
		query: 'practicante de sistemas',
		expectedDocuments: [
			'Miriam_Guadalupe_Jeronimo_Avalos_Practicante Sistemas.pdf',
			'Luis_Millán_Practicante_TI.pdf',
		],
		tags: ['cv', 'perfil'],
	},
	{
		id: 'q03-uriel',
		query: 'curriculum de Uriel',
		expectedDocuments: ['Cv_Uriel_ITS 1.pdf'],
		tags: ['cv', 'persona'],
	},
	{
		id: 'q04-telecom',
		query: 'contrato de telecomunicaciones',
		expectedDocuments: [
			'Contrato Marco de Prestacion de Servicios de Telecomunicaciones MBT MOVIL- DO SOCIAL- TRONCAL.pdf',
		],
		tags: ['legal', 'contrato'],
	},
	{
		id: 'q05-acta-publy',
		query: 'acta constitutiva Publy Internacional',
		expectedDocuments: ['Acta Consititivia Publy Internacional.pdf'],
		tags: ['legal', 'acta'],
	},
	{
		id: 'q06-constancia-soluciones',
		query: 'constancia fiscal soluciones',
		expectedDocuments: ['CONSTANCIA SOLUCIONES.pdf'],
		tags: ['fiscal', 'constancia'],
	},
	{
		id: 'q07-ouzo',
		query: 'OUZO construccion constancia',
		expectedDocuments: ['OUZO CONSTRUCCION.pdf'],
		tags: ['fiscal', 'constancia'],
	},
	{
		id: 'q08-capacitacion',
		query: 'recursos de capacitacion',
		expectedDocuments: [
			'RECURSOS DE CAPACITACION YE.pdf',
			'RIEU RECURSOS DE CAPACITACION.pdf',
		],
		tags: ['operativo', 'capacitacion'],
	},
	{
		id: 'q09-playbook',
		query: 'playbook operativo shared drives lastpass',
		expectedDocuments: [
			'Virttum_Playbook_Operativo_SharedDrives_LastPass_v1.docx',
		],
		tags: ['operativo', 'playbook'],
	},
	{
		id: 'q10-modelo-operativo',
		query: 'modelo operativo granja de pollitos',
		expectedDocuments: ['Modelo operativo Granja de Pollitos v1.pdf'],
		tags: ['modelo', 'operativo'],
	},
	{
		id: 'q11-roi-pollitos',
		query: 'modelo de ROI granja de pollitos',
		expectedDocuments: ['Modelo de ROI Granja de Pollitos.pdf'],
		tags: ['modelo', 'roi'],
	},
	{
		id: 'q12-competencias',
		query: 'matriz de competencias productivas',
		expectedDocuments: ['Matriz de Competencias Productivas v1.pdf'],
		tags: ['operativo', 'competencias'],
	},
];

function normalize(value) {
	return String(value ?? '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim();
}

function resultTitle(result) {
	return (
		result?.title ??
		result?.metadata?.title ??
		result?.metadata?.fileName ??
		result?.metadata?.sourceFileName ??
		result?.metadata?.sourcePath ??
		result?.documentName ??
		''
	);
}

function resultPath(result) {
	return (
		result?.metadata?.sourcePath ??
		result?.metadata?.drivePath ??
		result?.metadata?.path ??
		''
	);
}

function resultScore(result) {
	return (
		result?.score?.finalScore ??
		result?.score?.final ??
		result?.score ??
		result?.finalScore ??
		null
	);
}

function findExpectedRank(results, expectedDocuments) {
	const expected = expectedDocuments.map(normalize);

	for (let i = 0; i < results.length; i += 1) {
		const title = normalize(resultTitle(results[i]));
		const sourcePath = normalize(resultPath(results[i]));

		const matched = expected.some((expectedName) => {
			return (
				title.includes(expectedName) ||
				sourcePath.includes(expectedName)
			);
		});

		if (matched) return i + 1;
	}

	return null;
}

function precisionAtK(results, expectedDocuments, k) {
	const expected = expectedDocuments.map(normalize);
	const topK = results.slice(0, k);

	const relevantCount = topK.filter((result) => {
		const title = normalize(resultTitle(result));
		const sourcePath = normalize(resultPath(result));

		return expected.some((expectedName) => {
			return (
				title.includes(expectedName) ||
				sourcePath.includes(expectedName)
			);
		});
	}).length;

	return relevantCount / k;
}

function recallAtK(results, expectedDocuments, k) {
	const topK = results.slice(0, k);
	const foundExpected = new Set();

	for (const result of topK) {
		const title = normalize(resultTitle(result));
		const sourcePath = normalize(resultPath(result));

		for (const expectedName of expectedDocuments) {
			const normalizedExpected = normalize(expectedName);

			if (
				title.includes(normalizedExpected) ||
				sourcePath.includes(normalizedExpected)
			) {
				foundExpected.add(expectedName);
			}
		}
	}

	return foundExpected.size / expectedDocuments.length;
}

function csvEscape(value) {
	if (value === null || value === undefined) return '';
	const text = String(value);
	if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
	return text;
}

function toCsv(rows) {
	if (rows.length === 0) return '';

	const headers = Object.keys(rows[0]);

	return [
		headers.map(csvEscape).join(','),
		...rows.map((row) =>
			headers.map((header) => csvEscape(row[header])).join(','),
		),
	].join('\n');
}

function toMarkdown(rows) {
	if (rows.length === 0) return '';

	const headers = Object.keys(rows[0]);
	const separator = headers.map(() => '---');

	return [
		`| ${headers.join(' | ')} |`,
		`| ${separator.join(' | ')} |`,
		...rows.map((row) => {
			return `| ${headers.map((header) => String(row[header] ?? '').replaceAll('|', '\\|')).join(' | ')} |`;
		}),
	].join('\n');
}

async function runSearch({ queryCase, mode }) {
	const request = {
		query: queryCase.query,
		filters: {
			sourceDriveId: SOURCE_DRIVE_ID,
		},
		options: { mode },
		pagination: { limit: SEARCH_LIMIT, offset: 0 },
	};

	const traceId = `eval-${runId}-${queryCase.id}-${mode}`;
	const startedAt = performance.now();

	let responseBody;
	let status;
	let ok = false;
	let errorMessage = '';

	try {
		const response = await fetch(`${BASE_URL}/search`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'x-correlation-id': traceId,
				'x-trace-id': traceId,
				Cookie: `indexa_sid=${INDEXA_SID}`,
			},
			body: JSON.stringify(request),
		});

		status = response.status;
		ok = response.ok;

		const raw = await response.text();

		try {
			responseBody = raw ? JSON.parse(raw) : null;
		} catch {
			responseBody = raw;
		}

		if (!response.ok) {
			errorMessage =
				typeof responseBody === 'object'
					? JSON.stringify(responseBody)
					: String(responseBody ?? '');
		}
	} catch (error) {
		status = 0;
		ok = false;
		errorMessage = error instanceof Error ? error.message : String(error);
		responseBody = { error: errorMessage };
	}

	const latencyMs = Math.round(performance.now() - startedAt);
	const results = Array.isArray(responseBody?.results)
		? responseBody.results
		: [];

	const expectedRank = findExpectedRank(results, queryCase.expectedDocuments);
	const pAtK = precisionAtK(
		results,
		queryCase.expectedDocuments,
		SEARCH_LIMIT,
	);
	const rAtK = recallAtK(results, queryCase.expectedDocuments, SEARCH_LIMIT);
	const mrr = expectedRank ? 1 / expectedRank : 0;

	const top1 = results[0] ?? null;

	const record = {
		runId,
		traceId,
		queryId: queryCase.id,
		query: queryCase.query,
		mode,
		status,
		ok,
		latencyMs,
		responseMode: responseBody?.mode ?? '',
		expectedDocuments: queryCase.expectedDocuments.join(' ; '),
		expectedRank: expectedRank ?? '',
		foundInTopK: expectedRank !== null && expectedRank <= SEARCH_LIMIT,
		precisionAtK: Number(pAtK.toFixed(4)),
		recallAtK: Number(rAtK.toFixed(4)),
		mrr: Number(mrr.toFixed(4)),
		resultCount: results.length,
		top1Title: resultTitle(top1),
		top1Score: resultScore(top1),
		top1SourcePath: resultPath(top1),
		errorMessage,
	};

	const payload = {
		metadata: {
			runId,
			traceId,
			queryId: queryCase.id,
			mode,
			startedAt: new Date().toISOString(),
			latencyMs,
			status,
			ok,
		},
		expectedDocuments: queryCase.expectedDocuments,
		request,
		response: responseBody,
		metrics: {
			expectedRank,
			foundInTopK: record.foundInTopK,
			precisionAtK: record.precisionAtK,
			recallAtK: record.recallAtK,
			mrr: record.mrr,
		},
	};

	const fileName = `${queryCase.id}-${mode}.json`;
	await writeFile(
		path.join(outputDir, 'raw', fileName),
		JSON.stringify(payload, null, 2),
		'utf8',
	);

	return record;
}

function summarize(rows) {
	const grouped = new Map();

	for (const row of rows) {
		if (!grouped.has(row.mode)) grouped.set(row.mode, []);
		grouped.get(row.mode).push(row);
	}

	const summary = [];

	for (const [mode, modeRows] of grouped.entries()) {
		const avg = (field) =>
			modeRows.reduce((sum, row) => sum + Number(row[field] || 0), 0) /
			modeRows.length;

		const successful = modeRows.filter((row) => row.ok).length;
		const foundTopK = modeRows.filter((row) => row.foundInTopK).length;

		summary.push({
			runId,
			mode,
			totalQueries: modeRows.length,
			successful,
			foundInTopK: foundTopK,
			hitRateAtK: Number((foundTopK / modeRows.length).toFixed(4)),
			avgPrecisionAtK: Number(avg('precisionAtK').toFixed(4)),
			avgRecallAtK: Number(avg('recallAtK').toFixed(4)),
			avgMrr: Number(avg('mrr').toFixed(4)),
			avgLatencyMs: Number(avg('latencyMs').toFixed(2)),
		});
	}

	return summary;
}

async function main() {
	await mkdir(path.join(outputDir, 'raw'), { recursive: true });

	const rows = [];

	console.log(`Running search evaluation`);
	console.log(`Base URL: ${BASE_URL}`);
	console.log(`Source Drive ID: ${SOURCE_DRIVE_ID}`);
	console.log(`Modes: ${SEARCH_MODES.join(', ')}`);
	console.log(`Limit: ${SEARCH_LIMIT}`);
	console.log(`Output: ${outputDir}`);
	console.log('');

	for (const queryCase of queries) {
		for (const mode of SEARCH_MODES) {
			process.stdout.write(`${queryCase.id} [${mode}]... `);

			const row = await runSearch({ queryCase, mode });
			rows.push(row);

			if (row.ok) {
				console.log(
					`ok ${row.latencyMs}ms | top1="${row.top1Title}" | rank=${row.expectedRank || 'not found'}`,
				);
			} else {
				console.log(`failed status=${row.status} ${row.errorMessage}`);
			}
		}
	}

	const summaryRows = summarize(rows);

	await writeFile(
		path.join(outputDir, 'evaluation-results.csv'),
		toCsv(rows),
		'utf8',
	);

	await writeFile(
		path.join(outputDir, 'evaluation-results.md'),
		toMarkdown(rows),
		'utf8',
	);

	await writeFile(
		path.join(outputDir, 'evaluation-summary.csv'),
		toCsv(summaryRows),
		'utf8',
	);

	await writeFile(
		path.join(outputDir, 'evaluation-summary.md'),
		toMarkdown(summaryRows),
		'utf8',
	);

	await writeFile(
		path.join(outputDir, 'evaluation-full.json'),
		JSON.stringify(
			{ runId, generatedAt: now.toISOString(), rows, summaryRows },
			null,
			2,
		),
		'utf8',
	);

	console.log('');
	console.log('Done.');
	console.log(`Raw requests/responses: ${path.join(outputDir, 'raw')}`);
	console.log(
		`Results CSV: ${path.join(outputDir, 'evaluation-results.csv')}`,
	);
	console.log(`Results MD: ${path.join(outputDir, 'evaluation-results.md')}`);
	console.log(
		`Summary CSV: ${path.join(outputDir, 'evaluation-summary.csv')}`,
	);
	console.log(`Summary MD: ${path.join(outputDir, 'evaluation-summary.md')}`);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});

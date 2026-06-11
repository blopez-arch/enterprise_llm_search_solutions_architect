/**
 * Contract validation helpers.
 * Lightweight shape-checking utilities for contract tests.
 * Uses runtime arrays exported from @indexa/contracts for enum validation.
 */

/**
 * Assert that an object has all specified required fields with non-null/undefined values.
 * @param {object} obj - The object to validate.
 * @param {string[]} fields - Required field paths (dot-notation supported for 1 level).
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateRequiredFields(obj, fields) {
	const errors = [];
	for (const field of fields) {
		const parts = field.split('.');
		let value = obj;
		for (const part of parts) {
			value = value?.[part];
		}
		if (value === undefined || value === null) {
			errors.push(`${field} is required`);
		}
	}
	return { valid: errors.length === 0, errors };
}

/**
 * Assert a value is in an allowed set.
 * @param {*} value - The value to check.
 * @param {readonly any[]} allowed - Allowed values array.
 * @param {string} fieldName - Field name for error messages.
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateEnum(value, allowed, fieldName) {
	if (!allowed.includes(value)) {
		return { valid: false, error: `${fieldName} must be one of: ${allowed.join(', ')}` };
	}
	return { valid: true };
}

/**
 * Assert a number is within a range.
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @param {string} fieldName
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateRange(value, min, max, fieldName) {
	if (typeof value !== 'number' || value < min || value > max) {
		return { valid: false, error: `${fieldName} must be between ${min} and ${max}` };
	}
	return { valid: true };
}

/**
 * Assert a string has content within length bounds.
 * @param {string} value
 * @param {number} minLen
 * @param {number} maxLen
 * @param {string} fieldName
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateStringLength(value, minLen, maxLen, fieldName) {
	if (typeof value !== 'string' || value.length < minLen || value.length > maxLen) {
		return { valid: false, error: `${fieldName} must be between ${minLen} and ${maxLen} characters` };
	}
	return { valid: true };
}

/**
 * Assert a value is a valid ISO 8601 date-time string.
 * @param {string} value
 * @param {string} fieldName
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateISODateTime(value, fieldName) {
	if (typeof value !== 'string') {
		return { valid: false, error: `${fieldName} must be a string` };
	}
	const date = new Date(value);
	if (isNaN(date.getTime())) {
		return { valid: false, error: `${fieldName} must be a valid ISO 8601 date-time` };
	}
	return { valid: true };
}

/**
 * Validate a full DocumentRecord shape.
 */
export function validateDocumentRecord(doc, contracts) {
	const errors = [];

	const required = validateRequiredFields(doc, [
		'id', 'source', 'processingStatus', 'metadata', 'accessPolicy',
		'chunkCount', 'versions', 'currentVersion', 'createdAt', 'updatedAt',
	]);
	errors.push(...required.errors);

	if (doc.source) {
		const sourceRequired = validateRequiredFields(doc.source, [
			'driveFileId', 'webViewLink', 'mimeType', 'drivePath',
			'fileName', 'sizeBytes', 'checksum', 'checksumAlgorithm', 'driveModifiedTime',
		]);
		errors.push(...sourceRequired.errors.map(e => `source.${e.replace(' is required', '')} is required`));

		if (doc.source.checksumAlgorithm && !['md5', 'sha256'].includes(doc.source.checksumAlgorithm)) {
			errors.push('source.checksumAlgorithm must be "md5" or "sha256"');
		}
	}

	if (doc.processingStatus) {
		const statusCheck = validateEnum(doc.processingStatus, contracts.DOCUMENT_PROCESSING_STATUSES, 'processingStatus');
		if (!statusCheck.valid) errors.push('processingStatus must be a valid DocumentProcessingStatus');
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate a full ChunkRecord shape.
 */
export function validateChunkRecord(chunk, contracts) {
	const errors = [];

	const required = validateRequiredFields(chunk, [
		'id', 'documentId', 'content', 'contentHash', 'location', 'tokenCount',
		'createdAt', 'updatedAt',
	]);
	errors.push(...required.errors);

	if (chunk.chunkIndex !== undefined && chunk.chunkIndex < 0) {
		errors.push('chunkIndex must be >= 0');
	}
	if (chunk.chunkIndex === undefined) {
		errors.push('chunkIndex is required');
	}

	if (typeof chunk.content === 'string' && chunk.content.length === 0) {
		errors.push('content must not be empty');
	}

	if (chunk.location) {
		if (chunk.location.endOffset < chunk.location.startOffset) {
			errors.push('location.endOffset must be >= location.startOffset');
		}
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate a PipelineJobRun shape.
 */
export function validatePipelineJobRun(job, contracts) {
	const errors = [];

	const required = validateRequiredFields(job, [
		'jobRunId', 'correlationId', 'tenantId', 'jobType', 'status',
		'queuedAt', 'counters', 'actor', 'integration', 'attemptNumber', 'maxAttempts',
	]);
	errors.push(...required.errors);

	if (job.jobType) {
		const check = validateEnum(job.jobType, contracts.PIPELINE_JOB_TYPES, 'jobType');
		if (!check.valid) errors.push('jobType must be a valid PipelineJobType');
	}

	if (job.status) {
		const check = validateEnum(job.status, contracts.PIPELINE_JOB_STATUSES, 'status');
		if (!check.valid) errors.push('status must be a valid PipelineJobStatus');
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate a SearchRequest shape.
 */
export function validateSearchRequest(req, contracts) {
	const errors = [];

	const queryCheck = validateStringLength(req.query, 1, 500, 'query');
	if (!queryCheck.valid) errors.push('query must be between 1 and 500 characters');

	if (req.topK !== undefined) {
		const topKCheck = validateRange(req.topK, 1, 100, 'topK');
		if (!topKCheck.valid) errors.push('topK must be between 1 and 100');
	}

	if (req.searchMode) {
		const check = validateEnum(req.searchMode, contracts.SEARCH_MODES, 'searchMode');
		if (!check.valid) errors.push('searchMode must be one of: semantic, lexical, hybrid');
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate a SearchResponse shape.
 */
export function validateSearchResponse(res, contracts) {
	const errors = [];

	const required = validateRequiredFields(res, [
		'hits', 'totalHits', 'page', 'pageSize', 'hasNextPage',
		'searchMode', 'traceId', 'correlationId', 'latencyMs', 'timestamp',
	]);
	errors.push(...required.errors);

	if (res.latencyMs !== undefined && res.latencyMs < 0) {
		errors.push('latencyMs must be >= 0');
	}

	if (res.searchMode) {
		const check = validateEnum(res.searchMode, contracts.SEARCH_MODES, 'searchMode');
		if (!check.valid) errors.push(check.error);
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate an ErrorResponse shape.
 */
export function validateErrorResponse(err, contracts) {
	const errors = [];

	const required = validateRequiredFields(err, [
		'errorCode', 'message', 'traceId', 'correlationId', 'timestamp', 'severity',
	]);
	errors.push(...required.errors);

	if (err.errorCode) {
		const check = validateEnum(err.errorCode, contracts.ERROR_CODES, 'errorCode');
		if (!check.valid) errors.push('errorCode must be a valid ErrorCode');
	}

	if (err.severity) {
		const check = validateEnum(err.severity, contracts.ERROR_SEVERITIES, 'severity');
		if (!check.valid) errors.push('severity must be one of: low, medium, high, critical');
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate a HealthResponse shape.
 */
export function validateHealthResponse(health) {
	const errors = [];
	const VALID_STATUSES = ['ok', 'degraded', 'unhealthy'];

	const required = validateRequiredFields(health, ['status', 'version', 'timestamp', 'uptimeSeconds']);
	errors.push(...required.errors);

	if (health.status && !VALID_STATUSES.includes(health.status)) {
		errors.push('status must be one of: ok, degraded, unhealthy');
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate a ReadinessResponse shape.
 */
export function validateReadinessResponse(readiness, contracts) {
	const errors = [];

	const required = validateRequiredFields(readiness, [
		'status', 'dependencies', 'version', 'timestamp', 'totalCheckDurationMs',
	]);
	errors.push(...required.errors);

	if (readiness.ready === undefined || readiness.ready === null) {
		errors.push('ready is required');
	}

	if (readiness.dependencies && Array.isArray(readiness.dependencies)) {
		for (let i = 0; i < readiness.dependencies.length; i++) {
			const dep = readiness.dependencies[i];
			if (dep.name) {
				const check = validateEnum(dep.name, contracts.DEPENDENCY_NAMES, `dependencies[${i}].name`);
				if (!check.valid) errors.push('dependency name must be a valid DependencyName');
			}
			if (dep.status) {
				const check = validateEnum(dep.status, contracts.DEPENDENCY_HEALTH_STATES, `dependencies[${i}].status`);
				if (!check.valid) errors.push('dependency status must be a valid DependencyHealth');
			}
		}
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate an IngestRequest shape.
 */
export function validateIngestRequest(req, contracts) {
	const errors = [];

	const required = validateRequiredFields(req, [
		'correlationId', 'tenantId', 'source', 'mode', 'triggeredBy', 'requestedAt',
	]);
	errors.push(...required.errors);

	if (req.mode) {
		const check = validateEnum(req.mode, contracts.INGEST_MODES, 'mode');
		if (!check.valid) errors.push('mode must be a valid IngestMode');
	}

	if (req.source) {
		const sourceRequired = validateRequiredFields(req.source, ['type', 'sourceId']);
		errors.push(...sourceRequired.errors);
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate an IngestResponse shape.
 */
export function validateIngestResponse(res) {
	const errors = [];

	const required = validateRequiredFields(res, [
		'correlationId', 'accepted', 'jobRunIds', 'totalDocumentsTargeted', 'respondedAt',
	]);
	errors.push(...required.errors);

	if (res.accepted !== undefined && typeof res.accepted !== 'boolean') {
		errors.push('accepted must be a boolean');
	}

	if (res.jobRunIds && !Array.isArray(res.jobRunIds)) {
		errors.push('jobRunIds must be an array');
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate a DeadLetterRecord shape.
 */
export function validateDeadLetterRecord(dl, contracts) {
	const errors = [];

	const required = validateRequiredFields(dl, [
		'deadLetterId', 'entityType', 'entityId', 'jobRunId', 'correlationId',
		'pipelineStage', 'integration', 'statusAtFailure', 'errorCode',
		'safeErrorMessage', 'attemptCount', 'lastRetryAction',
		'firstSeenAt', 'lastSeenAt', 'nextAction', 'severity', 'ownerArea',
	]);
	errors.push(...required.errors);

	if (dl.entityType) {
		const check = validateEnum(dl.entityType, contracts.DEAD_LETTER_ENTITY_TYPES, 'entityType');
		if (!check.valid) errors.push('entityType must be a valid DeadLetterEntityType');
	}

	if (dl.severity) {
		const check = validateEnum(dl.severity, contracts.DEAD_LETTER_SEVERITIES, 'severity');
		if (!check.valid) errors.push('severity must be a valid DeadLetterSeverity');
	}

	if (dl.pipelineStage) {
		const check = validateEnum(dl.pipelineStage, contracts.PIPELINE_JOB_TYPES, 'pipelineStage');
		if (!check.valid) errors.push('pipelineStage must be a valid PipelineJobType');
	}

	if (dl.nextAction) {
		const check = validateEnum(dl.nextAction, contracts.DEAD_LETTER_NEXT_ACTIONS, 'nextAction');
		if (!check.valid) errors.push('nextAction must be a valid DeadLetterNextAction');
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Validate a PipelineAuditEvent shape.
 */
export function validatePipelineAuditEvent(event, contracts) {
const errors = [];

const required = validateRequiredFields(event, [
'eventName', 'traceId', 'correlationId', 'tenantId', 'timestamp',
'actor', 'jobRunId', 'jobType', 'jobStatus', 'integration',
]);
errors.push(...required.errors);

if (event.eventName) {
const check = validateEnum(event.eventName, contracts.AUDIT_EVENT_NAMES, 'eventName');
if (!check.valid) errors.push('eventName must be a valid AuditEventName');
}

if (event.jobType) {
const check = validateEnum(event.jobType, contracts.PIPELINE_JOB_TYPES, 'jobType');
if (!check.valid) errors.push('jobType must be a valid PipelineJobType');
}

if (event.jobStatus) {
const check = validateEnum(event.jobStatus, contracts.PIPELINE_JOB_STATUSES, 'jobStatus');
if (!check.valid) errors.push('jobStatus must be a valid PipelineJobStatus');
}

if (event.actor && !event.actor.type) {
errors.push('actor.type is required');
}

return { valid: errors.length === 0, errors };
}

/**
 * Validate a ResultInteractionEvent shape.
 */
export function validateResultInteractionEvent(event, contracts) {
const errors = [];

const required = validateRequiredFields(event, [
'eventType', 'traceId', 'correlationId', 'tenantId', 'userId',
'timestamp', 'documentId', 'resultPosition', 'searchMode',
]);
errors.push(...required.errors);

if (event.searchMode) {
const check = validateEnum(event.searchMode, contracts.SEARCH_MODES, 'searchMode');
if (!check.valid) errors.push('searchMode must be a valid SearchMode');
}

if (event.resultPosition !== undefined && event.resultPosition < 0) {
errors.push('resultPosition must be >= 0');
}

return { valid: errors.length === 0, errors };
}

/**
 * Validate a FeedbackSubmittedEvent shape.
 */
export function validateFeedbackSubmittedEvent(event, contracts) {
const errors = [];

const required = validateRequiredFields(event, [
'eventType', 'traceId', 'correlationId', 'tenantId', 'userId',
'timestamp', 'documentId', 'signal', 'resultPosition', 'searchMode',
]);
errors.push(...required.errors);

if (event.signal) {
const check = validateEnum(event.signal, contracts.FEEDBACK_SIGNALS, 'signal');
if (!check.valid) errors.push('signal must be a valid FeedbackSignal');
}

if (event.searchMode) {
const check = validateEnum(event.searchMode, contracts.SEARCH_MODES, 'searchMode');
if (!check.valid) errors.push('searchMode must be a valid SearchMode');
}

return { valid: errors.length === 0, errors };
}

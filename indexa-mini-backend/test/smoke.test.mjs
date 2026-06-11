import assert from 'node:assert/strict';
import { test } from 'node:test';

import { INDEXA_CONTRACTS_PACKAGE } from '../packages/contracts/dist/index.js';
import { INDEXA_DOMAIN_PACKAGE } from '../packages/domain/dist/index.js';
import { createCorrelationId } from '../packages/observability/dist/index.js';

test('workspace packages expose scaffold exports', () => {
	assert.equal(INDEXA_CONTRACTS_PACKAGE, '@indexa/contracts');
	assert.equal(INDEXA_DOMAIN_PACKAGE, '@indexa/domain');
	assert.match(createCorrelationId(), /^[0-9a-f-]{36}$/);
});

import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadFrontendModule } from '../helpers/frontendDomHarness.js';

// REQ-SW-1235 (Issue #608): istovremeni pozivi za otvorene odluke dijele jedan zahtjev.
const { fetchOpenPendingDecisions } = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/api/simulationGovernmentApi.js', import.meta.url)));

test('tri istovremena poziva šalju jedan zahtjev, a poslije odgovora novi poziv šalje novi', async () => {
  const paths = [];
  globalThis.fetch = async (url) => {
    paths.push(String(url).split('/simulations/')[1]);
    return new Response(JSON.stringify({ data: { turnNumber: 1, pending: [] } }));
  };
  const results = await Promise.all([fetchOpenPendingDecisions(7), fetchOpenPendingDecisions(7), fetchOpenPendingDecisions(7)]);
  assert.deepEqual(paths, ['7/pending-decisions/open']);
  assert.ok(results.every((record) => record.turnNumber === 1));
  await fetchOpenPendingDecisions(7);
  await fetchOpenPendingDecisions(8);
  assert.equal(paths.length, 3);
});

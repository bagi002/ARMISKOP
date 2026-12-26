import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-sp-queue-')), 'q.sqlite');
const { initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { default: app } = await import('../../src/app.js');
await initializeDatabase();
const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}/api/simulations`;
test.after(() => server.close());

test('SP: red odluka vraca 200 za igraca', async () => {
  const simulation = await createSimulationRecord({
    name: 'SP red', startYear: 2030, mode: 'single_player', players: [{ name: 'Ana' }],
    states: [
      { name: 'Alfa', type: 'standard', startingBudgetEur: 500000, territoryKm2: 40000, playerIndex: 0 },
      { name: 'Beta', type: 'standard', startingBudgetEur: 500000, territoryKm2: 30000 }
    ]
  });
  const headers = { 'X-Player-Id': String(simulation.players[0].id) };
  const responses = await Promise.all([1, 2, 3].map(() => fetch(`${baseUrl}/${simulation.id}/pending-decisions/open`, { headers })));
  for (const response of responses) assert.equal(response.status, 200, JSON.stringify(await response.json()));
});

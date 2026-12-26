import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

// REQ-SW-647: diplomatski pregled dobija nationalities bez economy API-ja.

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-dip-nat-')), 't.sqlite');

const { initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();
const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
test.after(() => server.close());

test('GET diplomacy/states/:id vraca nationalities za tudji pregled', async () => {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1997',
    mode: 'single_player',
    players: [{ name: 'Ana' }],
    stateControl: { s2: 0 }
  });
  const croatia = simulation.states.find((state) => state.name === 'Hrvatska');
  assert.ok(croatia);

  const response = await fetch(
    `http://127.0.0.1:${port}/api/simulations/${simulation.id}/diplomacy/states/${croatia.id}`
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.ok(body.data?.nationalities);
  assert.ok(body.data.nationalities.total > 0);
  assert.ok(Array.isArray(body.data.nationalities.entries));
  assert.ok(body.data.nationalities.entries.some((entry) => entry.percent > 0 && entry.name));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';

// Ugnjezdeni runExclusive pod multiplayerGate ne smije deadlockovati (bug: beskonacno "Cuvanje...").
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-mutex-')), 'mutex.sqlite');

const { initializeDatabase } = await import('../../src/config/database.js');
const { runExclusive, runWithRequestWriteLock } = await import('../../src/middleware/writeMutex.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();
const server = app.listen(0);
const apiUrl = `http://127.0.0.1:${server.address().port}/api`;
test.after(() => server.close());

function fakeResponse() {
  const response = new EventEmitter();
  response.end = () => {
    response.emit('finish');
  };
  return response;
}

test('runExclusive je reentrantan unutar runWithRequestWriteLock scope-a', async () => {
  const response = fakeResponse();
  let nested = null;
  const locked = runWithRequestWriteLock(response, async () => {
    nested = await Promise.race([
      runExclusive(async () => 'ok'),
      new Promise((_, reject) => setTimeout(() => reject(new Error('deadlock')), 1000))
    ]);
  });
  // Zavrsi "HTTP" odgovor da se scope zatvori.
  await new Promise((resolve) => setTimeout(resolve, 20));
  response.end();
  await locked;
  assert.equal(nested, 'ok');
});

test('paralelni runExclusive ceka dok traje request lock (nema false-reentry)', async () => {
  const response = fakeResponse();
  let outerStarted = false;
  let parallelSawLock = false;
  const outer = runWithRequestWriteLock(response, async () => {
    outerStarted = true;
    await new Promise((resolve) => setTimeout(resolve, 80));
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(outerStarted, true);
  const parallel = runExclusive(async () => {
    parallelSawLock = true;
    return 'parallel';
  });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(parallelSawLock, false, 'drugi zahtjev ne smije uci dok prvi drzi katanac');
  response.end();
  await outer;
  assert.equal(await parallel, 'parallel');
  assert.equal(parallelSawLock, true);
});

test('PUT confederation-contributions u single_player zavrsava (gate + runExclusive)', async () => {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950',
    mode: 'single_player',
    players: [{ name: 'Ana' }],
    stateControl: { s0: 0 }
  });
  const simulationId = Number(simulation.id);
  const playerId = simulation.players[0].id;
  const fnrId = Number(simulation.states.find((state) => state.name === 'FNR Jugoslavija').id);
  const serbiaId = Number(simulation.states.find((state) => state.name === 'NR Srbija').id);

  const response = await fetch(`${apiUrl}/simulations/${simulationId}/states/${fnrId}/confederation-contributions`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Player-Id': String(playerId) },
    body: JSON.stringify({ contributions: [{ memberStateId: serbiaId, contributionPercent: 15 }] })
  });
  const json = await response.json();
  assert.equal(response.status, 200, JSON.stringify(json));
  const member = (json.data.confederationMembers ?? []).find((entry) => Number(entry.stateId) === serbiaId);
  assert.equal(Number(member?.contributionPercent), 15);
});

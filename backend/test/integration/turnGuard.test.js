import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-turn-guard-')), 'guard.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { parseExpectedTurnNumber, readTurnActivity, runTurnExclusive } = await import('../../src/services/simulationTurnGuard.js');
const { getMultiplayerStatus, markReady } = await import('../../src/services/multiplayer/multiplayerTurnService.js');
const { updateSimulationTimeline } = await import('../../src/repositories/simulationTurnRepository.js');

await initializeDatabase();
const inserted = await run(
  "INSERT INTO simulations (name, start_year, current_year, current_month, turn_number, mode) VALUES ('G', 2030, 2030, 1, 4, 'single');"
);
const simulationId = Number(inserted.lastID);

test('parseExpectedTurnNumber prihvata izostavljen ili nenegativan ceo broj', () => {
  assert.equal(parseExpectedTurnNumber({}), null);
  assert.equal(parseExpectedTurnNumber({ expectedTurnNumber: 3 }), 3);
  assert.throws(() => parseExpectedTurnNumber({ expectedTurnNumber: -1 }), { code: 'invalid_expected_turn' });
  assert.throws(() => parseExpectedTurnNumber({ expectedTurnNumber: 'x' }), { code: 'invalid_expected_turn' });
});

test('drugi istovremeni obracun iste simulacije se odbija', async () => {
  let release;
  let entered;
  const started = new Promise((resolve) => { entered = resolve; });
  const first = runTurnExclusive(simulationId, null, () => new Promise((resolve) => {
    release = resolve;
    entered();
  }));
  await started;
  await assert.rejects(runTurnExclusive(simulationId, null, async () => 'drugi'), { code: 'turn_in_progress' });
  release('prvi');
  assert.equal(await first, 'prvi');
  assert.equal(await runTurnExclusive(simulationId, null, async () => 'treci'), 'treci');
});

test('zastareli ocekivani potez se odbija, tacan prolazi', async () => {
  await assert.rejects(runTurnExclusive(simulationId, 3, async () => 'x'), { code: 'turn_already_processed' });
  assert.equal(await runTurnExclusive(simulationId, 4, async () => 'ok'), 'ok');
});

test('greska obracuna oslobadja zakljucavanje', async () => {
  await assert.rejects(runTurnExclusive(simulationId, null, async () => { throw new Error('pad'); }), /pad/);
  assert.equal(await runTurnExclusive(simulationId, null, async () => 'opet'), 'opet');
});

test('novi potez se objavljuje tek kada je cio obracun gotov (REQ-SW-665)', async () => {
  await runTurnExclusive(simulationId, 4, async (reportPhase) => {
    assert.equal((await readTurnActivity(simulationId)).processingPhase, 'calculation');
    await run('UPDATE simulations SET turn_number = 5 WHERE id = ?;', [simulationId]);
    reportPhase('decisions');
    const status = await getMultiplayerStatus(simulationId);
    assert.equal(status.turnNumber, 4);
    assert.equal(status.processing, true);
    assert.equal(status.processingPhase, 'decisions');
    reportPhase('chronicle');
    assert.equal((await getMultiplayerStatus(simulationId)).processingPhase, 'chronicle');
  });
  const finished = await getMultiplayerStatus(simulationId);
  assert.equal(finished.turnNumber, 5);
  assert.equal(finished.processing, false);
  assert.equal(finished.processingPhase, null);
  await run('UPDATE simulations SET turn_number = 4 WHERE id = ?;', [simulationId]);
});

test('potvrda spremnosti za već obračunat potez se odbija i ne važi za naredni (REQ-SW-1213)', async () => {
  const player = await run("INSERT INTO simulation_players (simulation_id, name, color) VALUES (?, 'Ana', '#aa0000');", [simulationId]);
  await assert.rejects(markReady(simulationId, Number(player.lastID), 3), { code: 'turn_already_processed', statusCode: 409 });
  const status = await getMultiplayerStatus(simulationId);
  assert.deepEqual([status.turnNumber, status.players[0].ready], [4, false]);
});

test('CAS upis timeline odbija drugi pomak istog poteza', async () => {
  await updateSimulationTimeline(simulationId, 2030, 4, 5, 4);
  await assert.rejects(updateSimulationTimeline(simulationId, 2030, 7, 5, 4), { code: 'turn_already_processed' });
  const [row] = await all('SELECT turn_number, current_month FROM simulations WHERE id = ?;', [simulationId]);
  assert.equal(Number(row.turn_number), 5);
  assert.equal(Number(row.current_month), 4);
});

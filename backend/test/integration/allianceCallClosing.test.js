import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addWarParticipantRecords, all, createSimulation, createState, createWarRecord,
  executeSimulationNextTurn, getWarDetailRecord, removeTemporaryDatabase, run
} from '../helpers/warBattleTestHarness.js';

// Otvoreni pozivi saveznika kada pozvana drzava udje u rat bilo kojim putem (REQ-SW-735).
const { answerDiplomacyOffer } = await import('../../src/services/diplomacy/diplomacyOfferService.js');
const { insertOffer } = await import('../../src/repositories/diplomacy/treatyOfferRepository.js');
const { createUnResolutionRecord, voteUnResolutionRecord } = await import('../../src/services/simulationUnService.js');

// Rat A protiv B i C; saveznik X ima po jedan otvoren poziv od B i C (strana B) i jedan od A (strana A).
async function setup() {
  const id = await createSimulation(`Pozivi-${Date.now()}-${Math.random()}`);
  const [a, b, c, x] = [await createState(id, 'A', 1000), await createState(id, 'B', 1000), await createState(id, 'C', 1000), await createState(id, 'X', 1000)];
  await createWarRecord(id, { name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [a], sideBParticipantIds: [b, c] });
  const [war] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [id]);
  const call = (from, side) => insertOffer(id, { kind: 'alliance_call', fromStateId: from, toStateId: x, warId: war.id, terms: { side }, createdTurn: 0, deadlineTurn: 1 });
  const calls = { fromB: await call(b, 'B'), fromC: await call(c, 'B'), fromA: await call(a, 'A') };
  const status = async (offerId) => (await all('SELECT status FROM simulation_treaty_offers WHERE id = ?;', [offerId]))[0].status;
  const statuses = async () => [await status(calls.fromB), await status(calls.fromC), await status(calls.fromA)];
  return { id, warId: Number(war.id), x, b, c, calls, statuses };
}

async function join(game, side) {
  const { war } = await getWarDetailRecord(game.id, game.warId);
  await addWarParticipantRecords(game.id, game.warId, { side, participantIds: [game.x], expectedVersion: war.version });
}

const refusals = async (game) => (await all(
  "SELECT state_b_id FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'alliance_refused' ORDER BY state_b_id;", [game.id]
)).map((row) => Number(row.state_b_id));

test('rucni ulazak zatvara samo pozive na istu stranu', async () => {
  const game = await setup();
  await join(game, 'B');
  assert.deepEqual(await game.statuses(), ['accepted', 'accepted', 'pending']);
});

test('ulazak na suprotnu stranu nije prihvatanje: pozivi isticu kao odbijeni', async () => {
  const game = await setup();
  await join(game, 'A');
  assert.deepEqual(await game.statuses(), ['pending', 'pending', 'accepted']);
  await executeSimulationNextTurn(game.id);
  assert.deepEqual(await game.statuses(), ['rejected', 'rejected', 'accepted']);
  assert.deepEqual(await refusals(game), [game.b, game.c]);
});

test('prihvatanje jednog poziva zatvara i ostale pozive na tu stranu, bez kazne pri isteku', async () => {
  const game = await setup();
  await run('DELETE FROM simulation_treaty_offers WHERE id = ?;', [game.calls.fromA]);
  await answerDiplomacyOffer(game.id, game.calls.fromB, 'accept');
  const rows = await all('SELECT status, result_note FROM simulation_treaty_offers WHERE simulation_id = ? ORDER BY id;', [game.id]);
  assert.deepEqual(rows.map((row) => [row.status, row.result_note]), [['accepted', 'Prihvaćena'], ['accepted', 'Država je već ušla u rat']]);
  await executeSimulationNextTurn(game.id);
  assert.deepEqual(await refusals(game), []);
});

test('ulazak po rezoluciji UN-a zatvara pozive na tu stranu', async () => {
  const game = await setup();
  for (const member of [game.b, game.x]) {
    await run('INSERT INTO simulation_un_memberships (simulation_id, state_id, joined_year, joined_month) VALUES (?, ?, 1950, 1);', [game.id, member]);
  }
  await createUnResolutionRecord(game.id, {
    title: 'Ulazak', description: 'Test', proposerStateId: game.b,
    measures: [{ measureType: 'war_entry', stateIds: [game.x], warId: game.warId, warSide: 'B' }]
  });
  const [resolution] = await all('SELECT id FROM simulation_un_resolutions WHERE simulation_id = ?;', [game.id]);
  await voteUnResolutionRecord(game.id, resolution.id, { voterStateId: game.x, vote: 'yes' });
  assert.deepEqual(await game.statuses(), ['accepted', 'accepted', 'pending']);
});

test.after(removeTemporaryDatabase);

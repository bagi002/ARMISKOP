import assert from 'node:assert/strict';
import test from 'node:test';
import { all, run } from '../helpers/economyTestHarness.js';

const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { createWarRecord } = await import('../../src/services/simulationWarService.js');
const { insertTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');
const { answerDiplomacyOffer } = await import('../../src/services/diplomacy/diplomacyOfferService.js');
const { closeStaleAllianceCalls } = await import('../../src/repositories/diplomacy/treatyOfferRepository.js');

// Zastarjeli poziv (pozivalac izasao iz rata) nema efekta: bez kazne i bez ulaska u rat (Issue #35, REQ-SW-738).
async function setup() {
  const states = ['A', 'B', 'C', 'E'].map((name) => ({ name, type: 'standard', startingBudgetEur: 1000, territoryKm2: 9000 }));
  const simulation = await createSimulationRecord({ name: 'Zastarjelo', startYear: 2030, states, map: { seed: 'zastarjelo', anchors: {} } });
  const simulationId = Number(simulation.id);
  const ids = Object.fromEntries((await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId])).map((row) => [row.name, Number(row.id)]));
  await insertTreaty(simulationId, { kind: 'alliance', stateAId: ids.B, stateBId: ids.E, startTurn: 0 });
  await createWarRecord(simulationId, { name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [ids.A], sideBParticipantIds: [ids.B] });
  const [war] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]);
  const [call] = await all("SELECT id FROM simulation_treaty_offers WHERE simulation_id = ? AND kind = 'alliance_call';", [simulationId]);
  return { simulationId, ids, war, callId: Number(call.id) };
}

const leave = (war, stateId) => run("UPDATE simulation_war_participants SET status = 'exited' WHERE war_id = ? AND state_id = ?;", [war.id, stateId]);
const penalties = async (simulationId) => (await all("SELECT id FROM simulation_relation_events WHERE simulation_id = ? AND kind IN ('alliance_refused', 'alliance_joined');", [simulationId])).length;
const callStatus = async (id) => (await all('SELECT status FROM simulation_treaty_offers WHERE id = ?;', [id]))[0].status;

test('rucno odbijanje zastarjelog poziva ne kaznjava primaoca', async () => {
  const { simulationId, ids, war, callId } = await setup();
  await leave(war, ids.B);
  await answerDiplomacyOffer(simulationId, callId, 'reject');
  assert.equal(await penalties(simulationId), 0);
  assert.equal(await callStatus(callId), 'expired');
});

test('rucno prihvatanje zastarjelog poziva ne uvodi primaoca u rat', async () => {
  const { simulationId, ids, war, callId } = await setup();
  await leave(war, ids.B);
  await answerDiplomacyOffer(simulationId, callId, 'accept');
  const [row] = await all('SELECT COUNT(*) AS n FROM simulation_war_participants WHERE war_id = ? AND state_id = ?;', [war.id, ids.E]);
  assert.equal(Number(row.n), 0);
  assert.equal(await callStatus(callId), 'expired');
});

test('izlazak pozivaoca odmah zatvara njegove otvorene pozive', async () => {
  const { ids, war, callId } = await setup();
  await closeStaleAllianceCalls(war.id, 3);
  assert.equal(await callStatus(callId), 'pending');
  await leave(war, ids.B);
  await closeStaleAllianceCalls(war.id, 3);
  assert.equal(await callStatus(callId), 'expired');
});

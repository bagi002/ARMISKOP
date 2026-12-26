import assert from 'node:assert/strict';
import test from 'node:test';
import { all, run } from '../helpers/economyTestHarness.js';

const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { createWarRecord, addWarParticipantRecords } = await import('../../src/services/simulationWarService.js');
const { insertTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');

// Ulazak u rat salje alliance_call saveznicima joinera (Issue #35, REQ-SW-738).
const NAMES = ['A', 'B', 'C', 'D', 'E', 'F'];
const STATES = NAMES.map((name) => ({ name, type: 'standard', startingBudgetEur: 1000, territoryKm2: 9000 }));

async function setup() {
  const simulation = await createSimulationRecord({ name: 'Ulazak', startYear: 2030, states: STATES, map: { seed: 'ulazak', anchors: {} } });
  const simulationId = Number(simulation.id);
  const ids = Object.fromEntries(
    (await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId])).map((row) => [row.name, Number(row.id)])
  );
  const ally = (left, right) => insertTreaty(simulationId, { kind: 'alliance', stateAId: ids[left], stateBId: ids[right], startTurn: 0 });
  return { simulationId, ids, ally };
}

const calls = (simulationId) => all(
  "SELECT from_state_id AS fromId, to_state_id AS toId, terms_json AS terms FROM simulation_treaty_offers WHERE simulation_id = ? AND kind = 'alliance_call' ORDER BY id;",
  [simulationId]
);

test('joiner zove svoje saveznike na svoju stranu, bez kontradikcije i duplikata', async () => {
  const { simulationId, ids, ally } = await setup();
  await ally('C', 'D'); // D: saveznik joinera C -> poziv na stranu B
  await ally('C', 'E'); await ally('E', 'A'); // E: saveznik i napadaca A -> kontradiktorno, bez poziva
  await ally('C', 'B'); // B je vec u ratu
  await createWarRecord(simulationId, {
    name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [ids.A], sideBParticipantIds: [ids.B]
  });
  const [war] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]);
  assert.equal((await calls(simulationId)).filter((row) => row.toId === ids.D).length, 0);

  await addWarParticipantRecords(simulationId, war.id, { side: 'B', participantIds: [ids.C] });
  const created = (await calls(simulationId)).filter((row) => row.fromId === ids.C);
  assert.deepEqual(created.map((row) => row.toId), [ids.D]);
  assert.equal(JSON.parse(created[0].terms).side, 'B');
});

test('stari poziv od drugog pozivaoca ne blokira novog; otvoren poziv se ne udvostrucuje', async () => {
  const { simulationId, ids, ally } = await setup();
  await ally('B', 'E'); await ally('C', 'E'); await ally('D', 'E');
  await createWarRecord(simulationId, {
    name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [ids.A], sideBParticipantIds: [ids.B]
  });
  const [war] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]);
  // B je (kao napadnut) pozvao E; poziv je odbijen i B je izasao iz rata.
  await run("UPDATE simulation_treaty_offers SET status = 'rejected' WHERE simulation_id = ? AND kind = 'alliance_call';", [simulationId]);
  await run("UPDATE simulation_war_participants SET status = 'exited' WHERE war_id = ? AND state_id = ?;", [war.id, ids.B]);

  await addWarParticipantRecords(simulationId, war.id, { side: 'B', participantIds: [ids.C] });
  assert.deepEqual((await calls(simulationId)).filter((row) => row.fromId === ids.C).map((row) => row.toId), [ids.E]);
  // E sada ima otvoren poziv za ovaj rat: drugi joiner ga ne duplira.
  await addWarParticipantRecords(simulationId, war.id, { side: 'B', participantIds: [ids.D] });
  assert.equal((await calls(simulationId)).filter((row) => row.fromId === ids.D).length, 0);
});

test('otvoren poziv drzave koja je izasla iz rata ne blokira novog pozivaoca', async () => {
  const { simulationId, ids, ally } = await setup();
  await ally('B', 'E'); await ally('C', 'E');
  await createWarRecord(simulationId, {
    name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [ids.A], sideBParticipantIds: [ids.B]
  });
  const [war] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]);
  // B je pozvao E (poziv je i dalje otvoren), a B je potpisao zaseban mir i izasao iz rata.
  assert.equal((await calls(simulationId)).filter((row) => row.fromId === ids.B && row.toId === ids.E).length, 1);
  await run("UPDATE simulation_war_participants SET status = 'exited' WHERE war_id = ? AND state_id = ?;", [war.id, ids.B]);

  await addWarParticipantRecords(simulationId, war.id, { side: 'B', participantIds: [ids.C] });
  assert.deepEqual((await calls(simulationId)).filter((row) => row.fromId === ids.C).map((row) => row.toId), [ids.E]);
});

test('istek: zastarjeli poziv se zatvara bez kazne, novi poziv kaznjava samo jednom', async () => {
  const { simulationId, ids, ally } = await setup();
  const { applyDiplomacyTurn } = await import('../../src/repositories/diplomacy/diplomacyTurnRepository.js');
  await ally('B', 'E'); await ally('C', 'E');
  await createWarRecord(simulationId, {
    name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [ids.A], sideBParticipantIds: [ids.B, ids.D]
  });
  const [war] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]);
  // B potpisuje separatni mir i izlazi, D ostaje na strani B; C ulazi i zove E.
  await run("UPDATE simulation_war_participants SET status = 'exited' WHERE war_id = ? AND state_id = ?;", [war.id, ids.B]);
  await addWarParticipantRecords(simulationId, war.id, { side: 'B', participantIds: [ids.C] });
  const rows = () => all("SELECT from_state_id AS fromId, status FROM simulation_treaty_offers WHERE simulation_id = ? AND kind = 'alliance_call' AND to_state_id = ? ORDER BY id;", [simulationId, ids.E]);
  assert.deepEqual((await rows()).map((row) => row.fromId), [ids.B, ids.C]);
  const penalties = async () => (await all("SELECT id FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'alliance_refused';", [simulationId])).length;
  await applyDiplomacyTurn(simulationId, { turnNumber: 99 });
  assert.deepEqual((await rows()).map((row) => row.status), ['expired', 'rejected']);
  assert.equal(await penalties(), 1);
});

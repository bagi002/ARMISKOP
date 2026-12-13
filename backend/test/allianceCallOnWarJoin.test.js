import assert from 'node:assert/strict';
import test from 'node:test';
import { all } from './economyTestHarness.js';

const { createSimulationRecord } = await import('./nationalityTestFactory.js');
const { createWarRecord, addWarParticipantRecords } = await import('../src/services/simulationWarService.js');
const { insertTreaty } = await import('../src/repositories/diplomacy/treatyRepository.js');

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

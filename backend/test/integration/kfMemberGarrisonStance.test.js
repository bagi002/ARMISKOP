import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { loadMemberGarrisonStance } = await import('../../src/services/confederation/confederationSecessionMilitaryService.js');

test.after(removeTemporaryDatabase);

// Issue #339 (REQ-SW-865): svijet generala KF dobija stav republika i odnos KF-republika.
test('stav republika za raspored vojske KF: zelja, sklonost KF i odnos; prazno za drzavu koja nije KF', async () => {
  const simulationId = await createSimulation('Raspored KF');
  const kf = await createState(simulationId, 'Konfederacija', 100);
  const hot = await createState(simulationId, 'Nemirna republika', 100);
  const loyal = await createState(simulationId, 'Lojalna republika', 100);
  await run('UPDATE simulation_states SET is_confederation = 1 WHERE id = ?;', [kf]);
  await run(
    `INSERT INTO simulation_confederation_members
       (simulation_id, confederation_state_id, member_state_id, contribution_percent, independence_desire, power_bias)
     VALUES (?, ?, ?, 10, 75, -20), (?, ?, ?, 10, 15, 30);`,
    [simulationId, kf, hot, simulationId, kf, loyal]
  );
  await setRelationValue(simulationId, kf, hot, -40, 0);
  const stance = await loadMemberGarrisonStance(simulationId, kf);
  const byId = new Map(stance.map((entry) => [entry.stateId, entry]));
  assert.equal(byId.get(hot).independenceDesire, 75);
  assert.equal(byId.get(hot).relation, -40);
  assert.equal(byId.get(loyal).powerBias, 30);
  assert.equal(byId.get(loyal).relation, 0);
  assert.deepEqual(await loadMemberGarrisonStance(simulationId, hot), []);
});

// Issue #375 (REQ-SW-893): stav republike nosi vojnu snagu republike i KF (poeni zadnjeg poteza).
test('stav republika za raspored vojske KF nosi poene vojske republike i KF', async () => {
  const simulationId = await createSimulation('Snaga republike KF');
  const kf = await createState(simulationId, 'Konfederacija', 100);
  const member = await createState(simulationId, 'Jaka republika', 100);
  await run('UPDATE simulation_states SET is_confederation = 1 WHERE id = ?;', [kf]);
  await run(
    `INSERT INTO simulation_confederation_members
       (simulation_id, confederation_state_id, member_state_id, contribution_percent, independence_desire, power_bias)
     VALUES (?, ?, ?, 10, 60, 0);`,
    [simulationId, kf, member]
  );
  await run(
    `INSERT INTO simulation_state_turn_stats (simulation_id, state_id, turn_number, year, month, army_points)
     VALUES (?, ?, 3, 1950, 1, 1000), (?, ?, 3, 1950, 1, 400);`,
    [simulationId, kf, simulationId, member]
  );
  const [entry] = await loadMemberGarrisonStance(simulationId, kf);
  assert.equal(entry.armyPoints, 400);
  assert.equal(entry.federalPoints, 1000);
});

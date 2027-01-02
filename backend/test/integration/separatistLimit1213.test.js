import test from 'node:test';
import assert from 'node:assert/strict';
import {
  all, createArmyWithUnit, createConfederation, createSimulation, createState, removeTemporaryDatabase, strongTank
} from '../helpers/warBattleTestHarness.js';

const { run } = await import('../../src/config/database.js');
const { loadRightsDemandAvailability } = await import('../../src/services/confederation/rightsDemandAvailability.js');
const { planRightsDemand } = await import('../../src/services/confederation/aiRightsDemandService.js');

test.after(removeTemporaryDatabase);

async function seed(desire) {
  const simulationId = await createSimulation(`Limit ${desire}`);
  const [serbia, croatia] = [await createState(simulationId, 'Srbija', 50000), await createState(simulationId, 'Hrvatska', 40000)];
  const federation = await createConfederation(simulationId, 'SFRJ', [serbia, croatia]);
  await createArmyWithUnit(simulationId, federation, 'JNA', 'Federalna jedinica', [{ ...strongTank, quantity: 100 }]);
  await run(
    `INSERT INTO simulation_state_turn_stats (simulation_id, state_id, turn_number, year, month, army_points)
       VALUES (?, ?, 0, 1950, 4, 20000);`,
    [simulationId, federation]
  );
  await run('UPDATE simulations SET current_month = 4 WHERE id = ?;', [simulationId]);
  await run(
    'UPDATE simulation_confederation_members SET independence_desire = ?, army_allowed = 1, army_limit = 800 WHERE member_state_id = ?;',
    [desire, croatia]
  );
  return { simulationId, croatia };
}

test('republika u pripremi kojoj limit smeta traži njegovo povećanje i van godišnjeg pulsa (#1213)', async () => {
  const { simulationId, croatia } = await seed(75);
  assert.equal((await loadRightsDemandAvailability(simulationId, croatia)).window, 'limit');
  const [membership] = await all('SELECT * FROM simulation_confederation_members WHERE member_state_id = ?;', [croatia]);
  const demand = await planRightsDemand(
    { simulationId, stateId: croatia }, { name: 'SFRJ', confederationId: Number(membership.confederation_state_id) }, { contributionPercent: 10 }
  );
  assert.equal(demand.action, 'rights_demand');
  assert.equal(demand.request.contributionPercent, null);
  assert.equal(demand.request.rules.armyLimit, null);
});

test('lojalna republika sa istim limitom ne dobija zahtjev van pulsa (#1213)', async () => {
  const { simulationId, croatia } = await seed(20);
  assert.equal((await loadRightsDemandAvailability(simulationId, croatia)).window, undefined);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createSimulation, createState, run } from '../helpers/warBattleTestHarness.js';
import {
  ensureUnArmyExists,
  listUnArmies,
  prepareUnArmyGenerals
} from '../../src/services/un/unArmyGeneralService.js';

// REQ-SW-558: mandat / mirovna misija automatski otvaraju UN vojsku.
async function setupUnSim() {
  const simulationId = await createSimulation('UN auto vojska');
  await createState(simulationId, 'Clanica', 10000);
  const [org] = await all(
    'SELECT un_state_id FROM simulation_un_organizations WHERE simulation_id = ?;',
    [simulationId]
  );
  return { simulationId, unStateId: Number(org.un_state_id) };
}

test('ensureUnArmyExists kreira prvu UN Force vojsku', async () => {
  const { simulationId } = await setupUnSim();
  assert.equal((await listUnArmies(simulationId)).length, 0);

  const first = await ensureUnArmyExists(simulationId);
  assert.equal(first.created, true);
  assert.equal(first.name, 'UN Force');
  assert.ok(first.armyId > 0);

  const second = await ensureUnArmyExists(simulationId);
  assert.equal(second.created, false);
  assert.equal(second.armyId, first.armyId);
  assert.equal((await listUnArmies(simulationId)).length, 1);
});

test('prepareUnArmyGenerals kreira vojsku kad postoji mirovna misija', async () => {
  const { simulationId } = await setupUnSim();
  await run(
    `
      INSERT INTO simulation_un_resolutions (
        simulation_id, resolution_number, title, description, proposer_state_id,
        status, resolution_type, peacekeeping_duration_turns,
        is_revoked, decided_year, decided_month
      ) VALUES (?, 1000, 'Mirovna', 'Opis', (
        SELECT id FROM simulation_states WHERE simulation_id = ? AND COALESCE(is_un_entity, 0) = 0 LIMIT 1
      ), 'adopted', 'policy', 12, 0, 1990, 1);
    `,
    [simulationId, simulationId]
  );

  assert.equal((await listUnArmies(simulationId)).length, 0);
  const result = await prepareUnArmyGenerals(simulationId);
  assert.equal(result.armies, 1);
  assert.ok(result.notes.some((note) => note.includes('Automatski kreirana UN vojska')));
  assert.equal((await listUnArmies(simulationId)).length, 1);
});

test('prepareUnArmyGenerals drzi stalni UN sastav i bez mandata, uz regulisan budzet (#261)', async () => {
  const { simulationId, unStateId } = await setupUnSim();
  const result = await prepareUnArmyGenerals(simulationId);
  assert.equal(result.armies, 1);
  const [army] = await listUnArmies(simulationId);
  const rows = await all(
    "SELECT option_key, params_json FROM simulation_mandates WHERE state_id = ? AND post = ? AND option_key = 'general.buy';",
    [unStateId, `general:${army.army_id}`]
  );
  assert.equal(JSON.parse(rows[0].params_json).budgetSharePercent, 15);
});

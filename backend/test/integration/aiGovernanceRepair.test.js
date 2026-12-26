import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-ai-gov-')), 't.sqlite');

const { initializeDatabase, all, run } = await import('../../src/config/database.js');
const {
  repairMismatchedGeneralMandates,
  listOrphanAiGovernmentStates
} = await import('../../src/services/government/aiGovernanceRepairService.js');
const { bootstrapStateMilitaryAi } = await import('../../src/services/defense/defenseAiBootstrapService.js');

await initializeDatabase();

async function seedSim() {
  await run(
    `INSERT INTO simulations (name, start_year, current_year, current_month, mode)
     VALUES ('AI repair', 1997, 1997, 1, 'single_player');`
  );
  const [{ id: simulationId }] = await all('SELECT id FROM simulations ORDER BY id DESC LIMIT 1;');
  await run(
    `INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation, player_id)
     VALUES (?, 'BiH', 0, 0, 1, NULL), (?, 'RS', 1000, 10, 0, NULL);`,
    [simulationId, simulationId]
  );
  const states = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
  const bih = states.find((row) => row.name === 'BiH').id;
  const rs = states.find((row) => row.name === 'RS').id;
  // Alone without player on BiH/RS — both AI. Create army on BiH, mandates wrongly on RS.
  await run(
    `INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, 'OS BiH');`,
    [simulationId, bih]
  );
  const [{ id: armyId }] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ?;', [simulationId]);
  await run(
    `INSERT INTO simulation_mandates
      (simulation_id, state_id, post, army_id, option_key, enabled, params_json, updated_turn)
     VALUES (?, ?, ?, ?, 'general.buy', 1, '{}', 0);`,
    [simulationId, rs, `general:${armyId}`, armyId]
  );
  await run(
    `INSERT INTO simulation_state_budget_pots (state_id, category, balance)
     VALUES (?, 'industry', 500000)
     ON CONFLICT(state_id, category) DO UPDATE SET balance = excluded.balance;`,
    [bih]
  );
  return { simulationId, bih, rs, armyId };
}

test('repairMismatchedGeneralMandates vraca generale na vlasnika vojske', async () => {
  const { simulationId, bih, rs, armyId } = await seedSim();
  const before = await all(
    'SELECT state_id FROM simulation_mandates WHERE army_id = ? AND option_key = ?;',
    [armyId, 'general.buy']
  );
  assert.equal(Number(before[0].state_id), rs);
  await repairMismatchedGeneralMandates(simulationId);
  const after = await all(
    'SELECT state_id FROM simulation_mandates WHERE army_id = ? AND option_key = ?;',
    [armyId, 'general.buy']
  );
  assert.equal(Number(after[0].state_id), bih);
});

test('listOrphanAiGovernmentStates nalazi KF bez premier mandata', async () => {
  const { simulationId, bih } = await seedSim();
  const orphans = await listOrphanAiGovernmentStates(simulationId);
  assert.ok(orphans.some((entry) => entry.stateId === bih));
  await bootstrapStateMilitaryAi(simulationId, bih, 0);
  const after = await listOrphanAiGovernmentStates(simulationId);
  assert.ok(!after.some((entry) => entry.stateId === bih));
});

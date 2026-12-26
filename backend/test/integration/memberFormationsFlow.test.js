import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-formations-')), 'test.sqlite');
const { all, run, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyStateNameScheduleTurn } = await import('../../src/services/stateNames/stateNameScheduleService.js');
const { loadDefenseOptions, planDefenseOption } = await import('../../src/services/defense/defensePlanService.js');
const { DEFENSE_EXECUTORS } = await import('../../src/services/defense/defenseExecutors.js');
const { loadDefenseWorld } = await import('../../src/repositories/defense/defenseWorldRepository.js');
const { createSimulationArmy } = await import('../../src/repositories/simulationArmyRepository.js');
await initializeDatabase();

// REQ-SW-751 / REQ-SW-752: Hrvatska u SFRJ formira TO, MUP i ZNG po limitu, a poslije izlaska ih spaja u Hrvatsku vojsku.
async function runOption(simulationId, stateId, key) {
  const options = await loadDefenseOptions(stateId);
  const world = await loadDefenseWorld(simulationId, stateId);
  const plan = await planDefenseOption(key, world, options);
  const report = { actions: [], skipped: [], spent: 0 };
  await DEFENSE_EXECUTORS[key]({ simulationId, stateId, world, plan, params: options[key].params, report });
  return { plan, report };
}

const armyNames = async (stateId) => (await all('SELECT name FROM simulation_armies WHERE state_id = ? ORDER BY id;', [stateId])).map((row) => row.name);

async function addUnit(simulationId, armyId, name) {
  const [kov] = await all("SELECT id FROM simulation_army_groups WHERE army_id = ? AND name = 'KoV';", [armyId]);
  const parent = kov?.id ?? null;
  const result = await run(
    `INSERT INTO simulation_army_groups (simulation_id, army_id, parent_group_id, group_type, name, unit_type, personnel)
     VALUES (?, ?, ?, 'unit', ?, 'infantry_battalion', 300);`, [simulationId, armyId, parent, name]);
  await run(`INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity)
     VALUES (?, ?, ?, 'M70', 'small_arms', 1, 1, 1, 100, 300);`, [simulationId, armyId, result.lastID]);
}

test('clanica formira formacije po limitu KF, a poslije izlaska ih spaja u glavnu vojsku', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const hr = Number(game.states.find((state) => state.name === 'NR Hrvatska').id);
  await run('UPDATE simulations SET current_year = 1984 WHERE id = ?;', [id]);
  await applyStateNameScheduleTurn(id);
  await run('UPDATE simulation_confederation_members SET army_allowed = 1, army_limit = 800 WHERE member_state_id = ?;', [hr]);

  await runOption(id, hr, 'defense.createArmy');
  assert.deepEqual(await armyNames(hr), ['Teritorijalna odbrana SR Hrvatske']);
  await runOption(id, hr, 'defense.createArmy');
  assert.deepEqual(await armyNames(hr), ['Teritorijalna odbrana SR Hrvatske'], 'limit 800 ne otvara MUP');

  await run('UPDATE simulation_confederation_members SET army_limit = 5000 WHERE member_state_id = ?;', [hr]);
  await runOption(id, hr, 'defense.createArmy');
  await runOption(id, hr, 'defense.createArmy');
  assert.deepEqual(await armyNames(hr), ['Teritorijalna odbrana SR Hrvatske', 'Specijalna policija MUP-a Hrvatske', 'Zbor narodne garde']);

  const armies = await all('SELECT id, name FROM simulation_armies WHERE state_id = ? ORDER BY id;', [hr]);
  await addUnit(id, armies[2].id, '1. brigada ZNG');
  await addUnit(id, armies[2].id, '2. brigada ZNG');
  await addUnit(id, armies[2].id, '3. brigada ZNG');

  // Izlazak iz federacije: TO postaje Hrvatska vojska, formacije se gase postepeno.
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;', [id, hr]);
  await applyStateNameScheduleTurn(id);
  assert.equal((await armyNames(hr))[0], 'Hrvatska vojska');

  const first = await runOption(id, hr, 'defense.armyBalance');
  assert.deepEqual(first.report.skipped, []);
  const units = async (armyId) => (await all("SELECT COUNT(*) AS n FROM simulation_army_groups WHERE army_id = ? AND group_type = 'unit' AND is_default = 0;", [armyId]))[0].n;
  assert.equal(await units(armies[0].id), 2);
  for (let turn = 0; turn < 4; turn += 1) await runOption(id, hr, 'defense.armyBalance');
  assert.deepEqual(await armyNames(hr), ['Hrvatska vojska']);
  assert.equal(await units(armies[0].id), 3);
  const [weapons] = await all('SELECT SUM(quantity) AS q FROM simulation_army_weapon_stacks WHERE army_id = ?;', [armies[0].id]);
  assert.equal(weapons.q, 900);
});

test('clanica bez osnovne formacije prvo dobija TO, ne MUP', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const sr = Number(game.states.find((state) => state.name === 'NR Srbija').id);
  await run('UPDATE simulations SET current_year = 1975 WHERE id = ?;', [id]);
  await applyStateNameScheduleTurn(id);
  await run('UPDATE simulation_confederation_members SET army_allowed = 1, army_limit = NULL WHERE member_state_id = ?;', [sr]);
  await runOption(id, sr, 'defense.createArmy');
  assert.deepEqual(await armyNames(sr), ['Teritorijalna odbrana SR Srbije']);
  await createSimulationArmy(id, { stateId: sr, name: 'Moja garda' });
  await runOption(id, sr, 'defense.createArmy');
  assert.ok((await armyNames(sr)).includes('Specijalna jedinica MUP-a Srbije'));
});

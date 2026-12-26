import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { isAutoArmyName, resolveArmyRoster, resolveSurplusArmies } from '../../../shared/military/index.js';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-surplus-')), 'test.sqlite');
const { all, run, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyStateNameScheduleTurn } = await import('../../src/services/stateNames/stateNameScheduleService.js');
const { loadDefenseOptions, planDefenseOption } = await import('../../src/services/defense/defensePlanService.js');
const { DEFENSE_EXECUTORS } = await import('../../src/services/defense/defenseExecutors.js');
const { loadDefenseWorld } = await import('../../src/repositories/defense/defenseWorldRepository.js');
const { createSimulationArmy } = await import('../../src/repositories/simulationArmyRepository.js');
await initializeDatabase();

// REQ-SW-766 (Issue #119): drzava drzi broj vojski iz scenarija, a automatski visak se spaja u glavnu vojsku.
test('samo automatska imena preko predvidjenog broja su visak', () => {
  assert.equal(isAutoArmyName('Vojska SFR Jugoslavija', 'SFR Jugoslavija'), true);
  assert.equal(isAutoArmyName('2. vojska SFR Jugoslavija', 'SFR Jugoslavija'), true);
  assert.equal(isAutoArmyName('Moja. vojska SFR Jugoslavija', 'SFR Jugoslavija'), false);
  assert.equal(isAutoArmyName('Jugoslovenska narodna armija', 'SFR Jugoslavija'), false);
  assert.equal(resolveArmyRoster(0), 1);
  const armies = [{ name: 'JNA' }, { name: 'Vojska X' }, { name: 'Moja garda' }, { name: '2. vojska X' }];
  assert.deepEqual(resolveSurplusArmies(armies, 'X', 1).surplus.map((army) => army.name), ['Vojska X', '2. vojska X']);
  assert.deepEqual(resolveSurplusArmies(armies, 'X', 3).surplus.map((army) => army.name), ['2. vojska X']);
  assert.deepEqual(resolveSurplusArmies([{ name: 'Vojska X' }], 'X', 1).surplus, []);
});

const allEnabled = async (stateId) => {
  const options = await loadDefenseOptions(stateId);
  return Object.fromEntries(Object.entries(options).map(([key, option]) => [key, { ...option, enabled: true }]));
};

async function runOption(simulationId, stateId, key) {
  const options = await allEnabled(stateId);
  const world = await loadDefenseWorld(simulationId, stateId);
  const plan = await planDefenseOption(key, world, options);
  const report = { actions: [], skipped: [], spent: 0 };
  await DEFENSE_EXECUTORS[key]({ simulationId, stateId, world, plan, params: options[key].params, report });
  assert.deepEqual(report.skipped, []);
  return plan;
}

const armyRows = (stateId) => all('SELECT id, name FROM simulation_armies WHERE state_id = ? ORDER BY id;', [stateId]);

test('SFRJ ima samo JNA: visak predaje generala, novac, nabavku, jedinice i oruzje', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const yu = Number(game.states.find((state) => state.name === 'FNR Jugoslavija').id);
  await run('UPDATE simulations SET current_year = 1987 WHERE id = ?;', [id]);
  await applyStateNameScheduleTurn(id);
  await runOption(id, yu, 'defense.createArmy');
  assert.deepEqual((await armyRows(yu)).map((army) => army.name), ['Jugoslovenska narodna armija']);

  for (const name of ['Vojska SFR Jugoslavija', '2. vojska SFR Jugoslavija']) await createSimulationArmy(id, { stateId: yu, name });
  const [jna, second, third] = await armyRows(yu);
  const reserveOf = async (armyId) => (await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 1;', [armyId]))[0].id;
  const secondReserve = await reserveOf(second.id);
  await run(`INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity)
     VALUES (?, ?, ?, 'MT-LB', 'armored_vehicles', 27, 33, 42, 8100, 7);`, [id, second.id, secondReserve]);
  await run(`INSERT INTO simulation_army_groups (simulation_id, army_id, group_type, name, unit_type, personnel)
     VALUES (?, ?, 'unit', '1. bataljon', 'infantry_battalion', 300);`, [id, third.id]);
  await run(`INSERT INTO simulation_procurement_tenders (simulation_id, state_id, army_id, group_id, category, quantity, created_turn, expires_turn)
     VALUES (?, ?, ?, ?, 'tanks', 10, 1, 9);`, [id, yu, second.id, secondReserve]);
  await run('INSERT INTO simulation_army_budget_pots (army_id, simulation_id, state_id, balance) VALUES (?, ?, ?, 5000) ON CONFLICT(army_id) DO UPDATE SET balance = 5000;', [second.id, id, yu]);
  await run('INSERT INTO simulation_army_budget_shares (army_id, state_id, percent) VALUES (?, ?, 36) ON CONFLICT(army_id) DO UPDATE SET percent = 36;', [second.id, yu]);
  await run(`INSERT INTO simulation_mandates (simulation_id, state_id, post, army_id, option_key, enabled) VALUES (?, ?, ?, ?, 'general.buy', 1);`,
    [id, yu, `general:${second.id}`, second.id]);

  // Ciljevi dok visak jos postoji: samo glavna vojska.
  const world = await loadDefenseWorld(id, yu);
  const goals = await planDefenseOption('defense.generals', world, await allEnabled(yu));
  assert.ok(goals.actions.every((action) => action.armyId === jna.id));

  const plan = await runOption(id, yu, 'defense.armyBalance');
  assert.deepEqual(plan.actions.filter((action) => action.armyId === second.id || action.fromArmyId === second.id)
    .map((action) => action.kind), ['retire', 'merge_reserve', 'delete']);
  assert.equal((await armyRows(yu)).some((army) => army.id === second.id), false);
  assert.deepEqual(await all('SELECT enabled FROM simulation_mandates WHERE army_id = ?;', [second.id]), []);
  assert.deepEqual(await all('SELECT percent FROM simulation_army_budget_shares WHERE army_id = ?;', [second.id]), []);
  for (let turn = 0; turn < 4; turn += 1) await runOption(id, yu, 'defense.armyBalance');

  assert.deepEqual((await armyRows(yu)).map((army) => army.name), ['Jugoslovenska narodna armija']);
  const [weapons] = await all("SELECT SUM(quantity) AS q FROM simulation_army_weapon_stacks WHERE army_id = ? AND name = 'MT-LB';", [jna.id]);
  assert.equal(weapons.q, 7);
  const [unit] = await all("SELECT personnel FROM simulation_army_groups WHERE army_id = ? AND unit_type = 'infantry_battalion';", [jna.id]);
  assert.equal(unit.personnel, 300);
  const [tender] = await all('SELECT army_id, group_id FROM simulation_procurement_tenders WHERE simulation_id = ?;', [id]);
  assert.deepEqual([tender.army_id, tender.group_id], [jna.id, await reserveOf(jna.id)]);
  const [pot] = await all('SELECT balance FROM simulation_army_budget_pots WHERE army_id = ?;', [jna.id]);
  assert.equal(pot.balance, 5000);
  await runOption(id, yu, 'defense.createArmy');
  assert.equal((await armyRows(yu)).length, 1);
});

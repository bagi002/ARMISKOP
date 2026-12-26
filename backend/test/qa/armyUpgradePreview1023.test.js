import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';
import { planReserveUpgrade } from '../../../shared/weapons/reserveUpgradePlan.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord, upgradeSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { findSimulationArmyStructureById } = await import('../../src/repositories/simulationArmyStructureReadRepository.js');
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { buildArmyStructureIndex } = load('utils/armyCommandCenterUi.js');
const { listNodeUnits } = load('utils/armyWeaponBriefUi.js');

// Poeni prije potvrde moraju biti poeni koje jedinice stvarno dobiju (REQ-SW-1435, Issue #1023).
const add = (simulationId, armyId, groupId, name, category, attack, quantity, transit = null) => run(
  `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity, purchase_year, purchase_month, transit_kind, transit_ready_turn)
   VALUES (?, ?, ?, ?, ?, ?, ?, 10, 1, ?, 2030, 1, ?, ?);`,
  [simulationId, armyId, groupId, name, category, attack, attack / 2, quantity, transit, transit ? 2 : null]
);

async function buildArmy() {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId });
  const [{ id: armyId }] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  const create = async (payload) => {
    await createSimulationArmyGroupRecord(simulationId, armyId, payload);
    return Number((await all('SELECT MAX(id) AS id FROM simulation_army_groups WHERE army_id = ?;', [armyId]))[0].id);
  };
  const brigade = await create({ parentGroupId: null, type: 'holding', name: 'Brigada', nameIsAuto: false });
  const inner = await create({ parentGroupId: brigade, type: 'holding', name: 'Puk', nameIsAuto: false });
  const unit = (parentGroupId) => create({ parentGroupId, type: 'unit', name: '', nameIsAuto: true, unitType: 'infantry', personnel: 100 });
  const units = [await unit(inner), await unit(brigade), await unit(brigade)];
  const [{ id: reserve }] = await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 1;', [armyId]);
  const put = (groupId, ...stack) => add(simulationId, armyId, Number(groupId), ...stack);
  await put(units[0], 'Stara puška', 'small_arms', 5, 60);
  await put(units[0], 'Bolja puška', 'small_arms', 12, 40);
  await put(units[0], 'Stari top', 'artillery', 50, 3);
  await put(units[1], 'Stara puška', 'small_arms', 5, 100);
  await put(units[1], 'Stari top', 'artillery', 50, 1);
  await put(units[2], 'Loša puška', 'small_arms', 2, 80);
  await put(units[2], 'Loša puška', 'small_arms', 2, 20, 'to_active');
  await put(reserve, 'Nova puška', 'small_arms', 30, 70);
  await put(reserve, 'Dobra puška', 'small_arms', 11, 90);
  await put(reserve, 'Slaba puška', 'small_arms', 1, 90);
  await put(reserve, 'Najbolja puška', 'small_arms', 40, 25, 'to_reserve');
  await put(reserve, 'Novi top', 'artillery', 80, 2);
  return { simulationId, armyId: Number(armyId), brigade, units };
}

async function preview({ simulationId, armyId, brigade }, category) {
  const { groups } = await findSimulationArmyStructureById(simulationId, armyId);
  const index = buildArmyStructureIndex(groups);
  const units = listNodeUnits(index, index.groupsById.get(brigade));
  return { units, points: index.groupsById.get(brigade).points, plan: planReserveUpgrade({ units, reserveStacks: groups.find((group) => group.isDefault).weaponStacks, category }) };
}

test('prijedlog zamjene obećava tačno onoliko poena i komada koliko zamjena donese', async () => {
  const army = await buildArmy();
  const before = await preview(army);
  assert.deepEqual(before.units.map(({ id }) => Number(id)), (await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND group_type = ? AND is_default = 0 ORDER BY parent_group_id, id;', [army.armyId, 'unit'])).map(({ id }) => Number(id)));
  assert.ok(before.plan.quantity > 0);

  // Samo artiljerija: puške ostaju kakve jesu.
  const guns = await preview(army, 'artillery');
  assert.deepEqual(guns.plan.swaps.map(({ from, to, quantity }) => [from.name, to.name, quantity]), [['Stari top', 'Novi top', 1]], 'prva jedinica ima 3 topa preko tablice, pa je preskočena');
  await upgradeSimulationArmyGroupRecord(army.simulationId, army.armyId, army.brigade, { category: 'artillery' });
  const middle = await preview(army);
  assert.ok(Math.abs(middle.points - guns.points - guns.plan.gain) < 1e-6);
  assert.ok(Math.abs(middle.plan.gain - before.plan.gain + guns.plan.gain) < 1e-6);

  await upgradeSimulationArmyGroupRecord(army.simulationId, army.armyId, army.brigade);
  const after = await preview(army);
  assert.ok(Math.abs(after.points - middle.points - middle.plan.gain) < 1e-6, `obećano ${middle.plan.gain}, dobijeno ${after.points - middle.points}`);
  assert.equal(after.plan.quantity, 0, 'poslije zamjene nema više šta da se ponudi');
});

test('nepoznata kategorija se odbija prije bilo kakve izmjene', async () => {
  const army = await buildArmy();
  const { points } = await preview(army);
  await assert.rejects(upgradeSimulationArmyGroupRecord(army.simulationId, army.armyId, army.brigade, { category: 'brodovi' }), /Kategorija naoružanja je neispravna/);
  assert.equal((await preview(army)).points, points);
});

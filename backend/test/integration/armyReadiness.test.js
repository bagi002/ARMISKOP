import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const policy = await import('../../../shared/weapons/armyReadinessPolicy.js');
const { resolveGroupZones, resolveReserveGroupIdsFromRows } = await import('../../../shared/weapons/armyReserveGroups.js');
const { resolveArmyStackCondition, resolveConditionFactor, ARMY_WEAR_PROFILE } = await import('../../src/models/weaponAgingPolicy.js');
const { resolveWeaponPrice } = await import('../../src/models/weaponPricingPolicy.js');
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroup } = await import('../../src/repositories/simulationArmyStructureGroupRepository.js');
const { transferSimulationArmyWeaponStack } = await import('../../src/repositories/simulationArmyStructureWeaponMovementRepository.js');
const { findSimulationArmyStructureById } = await import('../../src/repositories/simulationArmyStructureReadRepository.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { setSimulationArmyGroupFormation } = await import('../../src/repositories/simulationArmyFormationRepository.js');

const STATS = { category: 'tanks', attack: 40, defense: 40, health: 40 };

test('pravila: odrzavanje po ceni, rezerva 5x manje, prebacivanje 1/2 poteza, brze starenje', () => {
  assert.equal(policy.ARMY_UPKEEP_RATE_PER_TURN, 0.025);
  assert.equal(policy.resolveStackUpkeep({ price: 1000, quantity: 3 }, 'active'), 75);
  assert.equal(policy.resolveStackUpkeep({ price: 1000, quantity: 3 }, 'reserve'), 15);
  assert.equal(policy.resolveStackUpkeep({ price: 1000, quantity: 3 }, 'to_active'), 75);
  assert.equal(policy.resolveReserveTransit(true, true, 7), null);
  assert.deepEqual(policy.resolveReserveTransit(false, true, 7), { kind: 'to_reserve', readyTurn: 8 });
  assert.deepEqual(policy.resolveReserveTransit(true, false, 7), { kind: 'to_active', readyTurn: 9 });
  assert.equal(policy.resolveReserveExtraWearMonths(3), 1.5);
  assert.equal(policy.resolveStackReadiness(true, null), 'reserve');
  assert.equal(policy.resolveStackReadiness(true, 'to_active'), 'to_active');

  const summary = policy.summarizeArmyUpkeep([
    { price: 100, quantity: 10, readiness: 'active' },
    { price: 100, quantity: 10, readiness: 'reserve' },
    { price: 100, quantity: 5, readiness: 'to_reserve' }
  ]);
  assert.deepEqual([summary.active.upkeep, summary.reserve.upkeep, summary.transit.upkeep], [25, 5, 12.5]);
  assert.equal(summary.perTurn, 42.5);

  const groups = [
    { id: 1, parent_group_id: null, is_default: 1 },
    { id: 2, parent_group_id: 1, is_default: 0 },
    { id: 3, parent_group_id: null, is_default: 0 }
  ];
  assert.deepEqual([...resolveReserveGroupIdsFromRows(groups)].sort(), [1, 2]);

  const stack = { purchase_year: 2000, purchase_month: 1, refit_months: 0, reserve_wear_months: 60 };
  const condition = resolveArmyStackCondition(stack, { year: 2010, month: 1 });
  assert.ok(Math.abs(condition - resolveConditionFactor(180, ARMY_WEAR_PROFILE)) < 1e-9);
});

async function setupArmy(simulationId, stateId) {
  const army = await createSimulationArmyRecord(simulationId, { name: 'Prva armija', stateId });
  const armyId = Number(army.id);
  const [reserve] = await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 1;', [armyId]);
  await createSimulationArmyGroup(simulationId, armyId, { parentGroupId: null, type: 'unit', name: 'Brigada' });
  const [unit] = await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 0;', [armyId]);
  // Oklopna jedinica sa naoruzanim vojnicima ima mjesta za tenkove (REQ-SW-318, REQ-SW-345).
  await run("UPDATE simulation_army_groups SET unit_type = 'armored', personnel = 200 WHERE id = ?;", [unit.id]);
  await run(
    `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity,
       purchase_year, purchase_month) VALUES (?, ?, ?, 'P-1', 'small_arms', 1, 1, 1, 1, 200, 2030, 1);`,
    [simulationId, armyId, Number(unit.id)]
  );
  const insert = await run(
    `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity,
       purchase_year, purchase_month) VALUES (?, ?, ?, 'T-1', 'tanks', 40, 40, 40, 1, 10, 2030, 1);`,
    [simulationId, armyId, Number(reserve.id)]
  );
  return { armyId, reserveId: Number(reserve.id), unitId: Number(unit.id), stackId: Number(insert.lastID) };
}

async function stackRows(armyId) {
  return all('SELECT * FROM simulation_army_weapon_stacks WHERE army_id = ? ORDER BY id;', [armyId]);
}

test('rezerva: izlazak traje 2 poteza, naoruzanje u prebacivanju se ne premesta, odrzavanje ide u rashode', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const { armyId, reserveId, unitId, stackId } = await setupArmy(simulationId, severId);

  await transferSimulationArmyWeaponStack(simulationId, armyId, stackId, { targetGroupId: unitId, quantity: 4 });
  const moved = (await stackRows(armyId)).find((row) => Number(row.group_id) === unitId && row.category === 'tanks');
  assert.deepEqual([moved.transit_kind, Number(moved.transit_ready_turn), Number(moved.quantity)], ['to_active', 2, 4]);
  await assert.rejects(
    () => transferSimulationArmyWeaponStack(simulationId, armyId, Number(moved.id), { targetGroupId: reserveId, quantity: 1 }),
    /prebacivanju/
  );

  const structure = await findSimulationArmyStructureById(simulationId, armyId);
  const price = resolveWeaponPrice(STATS);
  assert.ok(Math.abs(structure.upkeep.reserve.upkeep - price * 6 * 0.005) < 1e-6);
  assert.ok(Math.abs(structure.upkeep.transit.upkeep - price * 4 * 0.025) < 1e-6);
  assert.equal(structure.groups.find((group) => group.id === reserveId).isReserve, true);

  await executeSimulationNextTurn(simulationId);
  const [expense] = await all(
    "SELECT amount FROM simulation_state_turn_expenses WHERE state_id = ? AND turn_number = 0 AND category = 'army_upkeep';",
    [severId]
  );
  // Puske jedinice (aktivne) takodje imaju odrzavanje.
  const riflesUpkeep = structure.upkeep.active.upkeep;
  assert.ok(Math.abs(Number(expense.amount) - Math.round((price * 6 * 0.005 + price * 4 * 0.025 + riflesUpkeep) * 100) / 100) < 0.01);
  let rows = await stackRows(armyId);
  assert.equal(rows.find((row) => Number(row.group_id) === reserveId).reserve_wear_months, 1.5);
  assert.equal(rows.find((row) => Number(row.group_id) === unitId && row.category === 'tanks').transit_kind, 'to_active');

  await executeSimulationNextTurn(simulationId);
  rows = await stackRows(armyId);
  const arrived = rows.find((row) => Number(row.group_id) === unitId && row.category === 'tanks');
  assert.equal(arrived.transit_kind, null);
  assert.equal(Number(arrived.reserve_wear_months), 0);

  await transferSimulationArmyWeaponStack(simulationId, armyId, Number(arrived.id), { targetGroupId: reserveId, quantity: 1 });
  const goingBack = (await stackRows(armyId)).find((row) => row.transit_kind === 'to_reserve');
  assert.equal(Number(goingBack.transit_ready_turn), 3);
});

test('rezervni sastav: ulazak i aktivacija po 2 poteza, 3x jeftinije odrzavanje, 10% brze starenje, bez bitke', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const { armyId, reserveId, unitId, stackId } = await setupArmy(simulationId, severId);
  await run('UPDATE simulation_army_weapon_stacks SET group_id = ? WHERE id = ?;', [unitId, stackId]);

  await assert.rejects(() => setSimulationArmyGroupFormation(simulationId, armyId, reserveId, { action: 'reserve' }), /Rezervi/);
  let structure = await setSimulationArmyGroupFormation(simulationId, armyId, unitId, { action: 'reserve' });
  let unit = structure.groups.find((group) => group.id === unitId);
  assert.deepEqual([unit.formationStatus, unit.formationReadyTurn, unit.zonePhase], ['entering', 2, 'entering']);
  assert.equal(structure.weaponStacks[0].readiness, 'formation_entering');
  await assert.rejects(
    () => transferSimulationArmyWeaponStack(simulationId, armyId, stackId, { targetGroupId: reserveId, quantity: 1 }),
    /prelazu rezervnog sastava/
  );
  await executeSimulationNextTurn(simulationId);
  await executeSimulationNextTurn(simulationId);
  structure = await findSimulationArmyStructureById(simulationId, armyId);
  unit = structure.groups.find((group) => group.id === unitId);
  assert.equal(unit.formationStatus, 'reserve');
  const stack = structure.weaponStacks[0];
  assert.equal(stack.readiness, 'formation');
  assert.ok(Math.abs(stack.upkeepPerTurn - stack.price * stack.quantity * 0.025 / 3) < 1e-6);
  assert.equal(Number((await stackRows(armyId)).find((row) => row.category === 'tanks').reserve_wear_months), 0);

  await executeSimulationNextTurn(simulationId);
  assert.ok(Math.abs(Number((await stackRows(armyId)).find((row) => row.category === 'tanks').reserve_wear_months) - 0.3) < 1e-9);

  structure = await setSimulationArmyGroupFormation(simulationId, armyId, unitId, { action: 'activate' });
  assert.equal(structure.groups.find((group) => group.id === unitId).formationReadyTurn, 5);
  await executeSimulationNextTurn(simulationId);
  await executeSimulationNextTurn(simulationId);
  structure = await findSimulationArmyStructureById(simulationId, armyId);
  assert.equal(structure.groups.find((group) => group.id === unitId).formationStatus, null);
  assert.equal(structure.weaponStacks[0].readiness, 'active');
});

test('zone: holding u rezervnom sastavu vazi za podstablo, Rezerva ima prednost', () => {
  const zones = resolveGroupZones([
    { id: 1, parent_group_id: null, is_default: 0, formation_status: 'reserve' },
    { id: 2, parent_group_id: 1, is_default: 0 },
    { id: 3, parent_group_id: 1, is_default: 1 },
    { id: 4, parent_group_id: null, is_default: 0, formation_status: 'leaving', formation_ready_turn: 9 }
  ]);
  assert.deepEqual([zones.get(1).zone, zones.get(2).zone, zones.get(3).zone], ['formation', 'formation', 'reserve']);
  assert.equal(zones.get(2).ownerGroupId, 1);
  assert.deepEqual([zones.get(4).phase, zones.get(4).readyTurn], ['leaving', 9]);
  assert.equal(policy.resolveStackReadiness(zones.get(4), null), 'formation_leaving');
  assert.deepEqual(policy.resolveReserveTransit('active', zones.get(2), 3), { kind: 'to_formation', readyTurn: 5 });
});

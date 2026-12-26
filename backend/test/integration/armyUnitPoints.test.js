import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { listStateArmies } = await import('../../src/repositories/simulationStateArmyRepository.js');

async function insertGroup(simulationId, armyId, name, isDefault) {
  const result = await run(
    `INSERT INTO simulation_army_groups (simulation_id, army_id, group_type, name, is_default, personnel)
     VALUES (?, ?, 'unit', ?, ?, ?);`,
    [simulationId, armyId, name, isDefault ? 1 : 0, isDefault ? 0 : 600]
  );
  return result.lastID;
}

async function insertTanks(simulationId, armyId, groupId, quantity) {
  await run(
    `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity)
     VALUES (?, ?, ?, 'T-55', 'tanks', 30, 30, 30, 1000, ?);`,
    [simulationId, armyId, groupId, quantity]
  );
}

test('poeni vojske racunaju samo naoruzanje jedinica, ne Rezervu', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const army = await run('INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, ?);', [simulationId, severId, 'Test vojska']);
  const reserveId = await insertGroup(simulationId, army.lastID, 'Rezerva', true);
  const unitId = await insertGroup(simulationId, army.lastID, '1. jedinica', false);
  await insertTanks(simulationId, army.lastID, reserveId, 10);
  await insertTanks(simulationId, army.lastID, unitId, 2);

  const listed = (await listStateArmies(simulationId, [severId])).find((entry) => entry.id === army.lastID);
  const perTank = (30 + 30 * 0.8 + 30 * 0.3) / 3;
  assert.ok(Math.abs(listed.points - 2 * perTank) < 1e-6);
  assert.equal(listed.categories.tanks.quantity, 12);
});

test('rezervni sastav vrijedi 60% poena i vojnici mu se broje posebno', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const army = await run('INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, ?);', [simulationId, severId, 'Test vojska 2']);
  await insertGroup(simulationId, army.lastID, 'Rezerva', true);
  const activeId = await insertGroup(simulationId, army.lastID, '1. jedinica', false);
  const formationId = await insertGroup(simulationId, army.lastID, '2. jedinica', false);
  await run("UPDATE simulation_army_groups SET formation_status = 'reserve' WHERE id = ?;", [formationId]);
  await insertTanks(simulationId, army.lastID, activeId, 2);
  await insertTanks(simulationId, army.lastID, formationId, 5);
  for (const groupId of [activeId, formationId]) {
    await run(
      `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity)
       VALUES (?, ?, ?, 'M70', 'small_arms', 1, 1, 1, 10, 400);`,
      [simulationId, army.lastID, groupId]
    );
  }

  const listed = (await listStateArmies(simulationId, [severId])).find((entry) => entry.id === army.lastID);
  const perTank = (30 + 30 * 0.8 + 30 * 0.3) / 3;
  const perRifle = (1 + 0.8 + 0.3) / 3;
  assert.ok(Math.abs(listed.points - (2 * perTank + 400 * perRifle + 0.6 * (5 * perTank + 400 * perRifle))) < 1e-6);
  assert.equal(listed.activeSoldiers, 400);
  assert.equal(listed.formationSoldiers, 400);
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const temporaryDatabasePath = path.join(
  fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-war-test-')),
  'armiskop-test.sqlite'
);
process.env.ARMISKOP_DB_PATH = temporaryDatabasePath;

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createWarRecord, createPeaceAgreementRecord, addWarParticipantRecords, getWarDetailRecord } = await import(
  '../../src/services/simulationWarService.js'
);
const {
  createBattleRecord, concludeBattleRecord, getBattleDetailRecord, addBattleReinforcementRecords, withdrawBattleUnitRecords
} = await import('../../src/services/simulationBattleService.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { assignTestNationality } = await import('./nationalityTestFactory.js');
const { deleteSimulationStateRecord } = await import('../../src/services/simulationStateService.js');

await initializeDatabase();

async function createSimulation(name) {
  const result = await run(
    'INSERT INTO simulations (name, start_year, current_year, current_month, turn_number) VALUES (?, 1950, 1950, 1, 0);',
    [name]
  );
  const simulationId = Number(result.lastID);
  const unStateResult = await run(
    "INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_un_entity) VALUES (?, 'UN', 0, 0, 1);",
    [simulationId]
  );
  await run(
    'INSERT INTO simulation_un_organizations (simulation_id, un_state_id, treasury_budget, next_resolution_number) VALUES (?, ?, 0, 1000);',
    [simulationId, Number(unStateResult.lastID)]
  );

  return simulationId;
}

async function createState(simulationId, name, territories) {
  const result = await run(
    'INSERT INTO simulation_states (simulation_id, name, starting_budget, territories) VALUES (?, ?, 1000000, ?);',
    [simulationId, name, territories]
  );
  await assignTestNationality(simulationId, Number(result.lastID));

  return Number(result.lastID);
}

// Testovi rade direktan INSERT vojske (bez createArmyRecord), pa budzet vojske treba rucno:
// nabavka/modernizacija/prodaja drzavi placaju iz simulation_army_budget_pots (REQ-SW-383).
const TEST_ARMY_BUDGET = 10_000_000;

async function createArmyWithUnit(simulationId, stateId, armyName, unitName, stacks) {
  const armyResult = await run('INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, ?);', [
    simulationId,
    stateId,
    armyName
  ]);
  const armyId = Number(armyResult.lastID);
  await run(
    `INSERT INTO simulation_army_budget_pots (army_id, simulation_id, state_id, balance) VALUES (?, ?, ?, ?)
     ON CONFLICT (army_id) DO UPDATE SET balance = excluded.balance;`,
    [armyId, simulationId, stateId, TEST_ARMY_BUDGET]
  );
  await run(
    `INSERT INTO simulation_army_budget_shares (army_id, state_id, percent) VALUES (?, ?, 100)
     ON CONFLICT (army_id) DO UPDATE SET percent = excluded.percent, state_id = excluded.state_id;`,
    [armyId, stateId]
  );
  const groupResult = await run(
    "INSERT INTO simulation_army_groups (simulation_id, army_id, parent_group_id, group_type, name) VALUES (?, ?, NULL, 'unit', ?);",
    [simulationId, armyId, unitName]
  );
  const groupId = Number(groupResult.lastID);

  for (const stack of stacks) {
    await run(
      `
        INSERT INTO simulation_army_weapon_stacks
          (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity, purchase_year)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1000, ?, 1950);
      `,
      [simulationId, armyId, groupId, stack.name, stack.category, stack.attack, stack.defense, stack.health, stack.quantity]
    );
  }

  return { armyId, groupId };
}


async function createConfederation(simulationId, name, memberStateIds) {
  const result = await run(
    'INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation) VALUES (?, ?, 0, 0, 1);',
    [simulationId, name]
  );
  const confederationId = Number(result.lastID);
  await assignTestNationality(simulationId, confederationId);

  for (const memberStateId of memberStateIds) {
    await run(
      'INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 0);',
      [simulationId, confederationId, memberStateId]
    );
  }

  return confederationId;
}

async function buildWarScenario({ attackerStacks, defenderStacks, territories = 1000 }) {
  const simulationId = await createSimulation(`Sim-${Date.now()}-${Math.random()}`);
  const attackerStateId = await createState(simulationId, 'Napadacka', territories);
  const defenderStateId = await createState(simulationId, 'Odbrambena', territories);
  const attackerForce = await createArmyWithUnit(simulationId, attackerStateId, 'Prva armija', 'Prva brigada', attackerStacks);
  const defenderForce = await createArmyWithUnit(simulationId, defenderStateId, 'Druga armija', 'Druga brigada', defenderStacks);

  await createWarRecord(simulationId, {
    name: 'Granicni rat',
    sideAName: 'Savez Sever',
    sideBName: 'Savez Jug',
    sideAParticipantIds: [attackerStateId],
    sideBParticipantIds: [defenderStateId]
  });

  const detail = await getWarDetailRecord(simulationId, (await all('SELECT id FROM simulation_wars ORDER BY id DESC LIMIT 1;'))[0].id);

  return {
    simulationId,
    warId: detail.war.id,
    attackerStateId,
    defenderStateId,
    attackerForce,
    defenderForce,
    attackerParticipantId: detail.sides.A.participants[0].id,
    defenderParticipantId: detail.sides.B.participants[0].id
  };
}

async function createStandardBattle(scenario, overrides = {}) {
  return createBattleRecord(scenario.simulationId, scenario.warId, {
    name: 'Bitka za prevoj',
    attackerParticipantId: scenario.attackerParticipantId,
    defenderParticipantId: scenario.defenderParticipantId,
    targetTerritory: 100,
    backlineTerritory: 100,
    attackerGroupIds: [scenario.attackerForce.groupId],
    defenderGroupIds: [scenario.defenderForce.groupId],
    ...overrides
  });
}

const strongTank = { name: 'Tenk A', category: 'tanks', attack: 100, defense: 40, health: 100, quantity: 10 };
const weakTank = { name: 'Tenk B', category: 'tanks', attack: 20, defense: 20, health: 50, quantity: 10 };
const stalemateTank = { name: 'Tenk utvrdjeni', category: 'tanks', attack: 10, defense: 400, health: 900, quantity: 5 };

function removeTemporaryDatabase() {
  fs.rmSync(path.dirname(temporaryDatabasePath), { recursive: true, force: true });
}

// Jedinica po pravilima ljudstva (REQ-SW-317, REQ-SW-345): tip, ljudi i puske za naoruzane vojnike.
async function staffUnit(simulationId, armyId, groupId, { unitType = 'armored', personnel = 200, rifles = personnel } = {}) {
  await run('UPDATE simulation_army_groups SET unit_type = ?, personnel = ? WHERE id = ?;', [unitType, personnel, groupId]);
  if (rifles <= 0) return;
  await run(
    `INSERT INTO simulation_army_weapon_stacks
       (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity, purchase_year)
     VALUES (?, ?, ?, 'Puska test', 'small_arms', 1, 1, 1, 100, ?, 1950);`,
    [simulationId, armyId, groupId, rifles]
  );
}

export {
  createWarRecord,
  addBattleReinforcementRecords,
  addWarParticipantRecords,
  all,
  buildWarScenario,
  concludeBattleRecord,
  createBattleRecord,
  createPeaceAgreementRecord,
  createArmyWithUnit,
  createConfederation,
  createSimulation,
  createState,
  createStandardBattle,
  deleteSimulationStateRecord,
  executeSimulationNextTurn,
  getBattleDetailRecord,
  getWarDetailRecord,
  removeTemporaryDatabase,
  run,
  staffUnit,
  stalemateTank,
  strongTank,
  weakTank,
  withdrawBattleUnitRecords
};

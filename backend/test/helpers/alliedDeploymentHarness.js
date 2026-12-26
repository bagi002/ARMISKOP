import { all, run, stateIdByName } from './economyTestHarness.js';
import { createHexGrid, neighborIndex } from '../../../shared/map/hexGrid.js';

const { createSimulationRecord } = await import('./nationalityTestFactory.js');
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { insertTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');
const { createWarRecord } = await import('../../src/services/simulationWarService.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');

// Scenario za jedinice poslate savezniku (REQ-SW-936..940): Savez salje jedinicu Severu koji ratuje sa Jugom.
async function addUnit(simulationId, stateId, { personnel = 400, rifles = personnel, attack = 60 } = {}) {
  let [army] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ? AND is_allied_deployment = 0;', [simulationId, stateId]);
  if (!army) {
    await createSimulationArmyRecord(simulationId, { name: `Vojska ${stateId}`, stateId });
    [army] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  }
  const armyId = Number(army.id);
  await createSimulationArmyGroupRecord(simulationId, armyId, {
    parentGroupId: null, type: 'unit', name: '', nameIsAuto: true, unitType: 'infantry', personnel
  });
  const [group] = await all('SELECT MAX(id) AS id FROM simulation_army_groups WHERE army_id = ?;', [armyId]);
  const groupId = Number(group.id);
  await run(
    `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity,
       purchase_year, purchase_month) VALUES (?, ?, ?, 'Puska', 'small_arms', ?, ?, 10, 1, ?, 2030, 1);`,
    [simulationId, armyId, groupId, attack, attack, rifles]
  );
  return { armyId, groupId };
}

async function createDeploymentScenario({ allied = true, atWar = true } = {}) {
  const simulation = await createSimulationRecord({
    name: `Poslate jedinice ${Date.now()}-${Math.random()}`,
    startYear: 2030,
    states: [
      { name: 'Sever', type: 'standard', startingBudgetEur: 500000, territoryKm2: 40000 },
      { name: 'Jug', type: 'standard', startingBudgetEur: 500000, territoryKm2: 30000 },
      { name: 'Savez', type: 'standard', startingBudgetEur: 500000, territoryKm2: 30000 }
    ],
    map: { seed: 'grad-test', anchors: {}, cityNames: {} }
  });
  const simulationId = Number(simulation.id);
  const [severId, jugId, savezId] = await Promise.all(['Sever', 'Jug', 'Savez'].map((name) => stateIdByName(simulationId, name)));
  const unit = await addUnit(simulationId, savezId);
  let treatyId = null;
  if (allied) treatyId = await insertTreaty(simulationId, { kind: 'alliance', stateAId: savezId, stateBId: severId, startTurn: 0 });
  if (atWar) {
    await createWarRecord(simulationId, {
      name: 'Rat', sideAName: 'Sever', sideBName: 'Jug', sideAParticipantIds: [severId], sideBParticipantIds: [jugId]
    });
  }
  return { simulationId, severId, jugId, savezId, unit, treatyId };
}

// Susjedne celije na granici dvije drzave, van gradova.
async function borderPair(simulationId, leftId, rightId) {
  const record = await getSimulationMapRecord(simulationId);
  const grid = createHexGrid(record.map.cols, record.map.rows);
  const holderByCell = new Map(record.map.landCells.map((cell, local) => [cell, record.map.holders[local]]));
  const cityCells = new Set(record.cities.map((city) => city.cell));
  for (const [cell, holder] of holderByCell) {
    if (holder !== leftId || cityCells.has(cell)) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(grid, cell, direction);
      if (holderByCell.get(next) === rightId && !cityCells.has(next)) return { left: cell, right: next };
    }
  }
  throw new Error('Drzave nemaju granicu.');
}

async function unitRow(groupId) {
  const [row] = await all(
    `SELECT g.*, a.state_id, a.is_allied_deployment,
       (SELECT COALESCE(SUM(quantity), 0) FROM simulation_army_weapon_stacks w WHERE w.group_id = g.id) AS weapons
     FROM simulation_army_groups g INNER JOIN simulation_armies a ON a.id = g.army_id WHERE g.id = ?;`,
    [groupId]
  );
  return row ?? null;
}

const placeUnit = (groupId, cell) => run('UPDATE simulation_army_groups SET map_cell = ?, map_order = NULL WHERE id = ?;', [cell, groupId]);

export { addUnit, all, borderPair, createDeploymentScenario, placeUnit, run, unitRow };

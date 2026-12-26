import assert from 'node:assert/strict';
import test from 'node:test';
import {
  all,
  buildWarScenario,
  createArmyWithUnit,
  createPeaceAgreementRecord,
  createStandardBattle,
  executeSimulationNextTurn,
  getWarDetailRecord,
  removeTemporaryDatabase
} from '../helpers/warBattleTestHarness.js';

const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { updateSimulationStateRecord } = await import('../../src/services/simulationStateService.js');
const { createSimulationMapRecord, getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
const { cellCenterX, cellCenterY, createHexGrid } = await import('../../../shared/map/index.js');

function countHolders(map) {
  const counts = new Map();
  map.holders.forEach((holder) => counts.set(holder, (counts.get(holder) ?? 0) + 1));
  return counts;
}

function findBorderPoint(map, attackerStateId, defenderStateId) {
  const grid = createHexGrid(map.cols, map.rows);
  const localByCell = new Map(map.landCells.map((cell, local) => [cell, local]));
  for (const [local, cell] of map.landCells.entries()) {
    if (map.holders[local] !== defenderStateId) continue;
    const row = Math.floor(cell / map.cols);
    const col = cell % map.cols;
    const offsets = row % 2 === 0
      ? [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]]
      : [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
    for (const [dc, dr] of offsets) {
      const neighbor = localByCell.get((row + dr) * map.cols + col + dc);
      if (neighbor !== undefined && map.holders[neighbor] === attackerStateId) {
        return { x: cellCenterX(grid, cell), y: cellCenterY(grid, cell) };
      }
    }
  }
  return null;
}

async function buildMappedScenario() {
  const scenario = await buildWarScenario({
    attackerStacks: [{ name: 'Tenk A', category: 'tanks', attack: 400, defense: 200, health: 400, quantity: 40 }],
    defenderStacks: [{ name: 'Tenk B', category: 'tanks', attack: 5, defense: 5, health: 20, quantity: 2 }],
    territories: 5000
  });
  await createSimulationMapRecord(scenario.simulationId, { seed: 'test-seed', anchors: {} });
  const { map } = await getSimulationMapRecord(scenario.simulationId);
  return { scenario, map };
}

test('kreiranje simulacije sa mapom cuva tacan broj celija i boje', async () => {
  const simulation = await createSimulationRecord({
    name: 'Mapa test',
    startYear: 1990,
    states: [
      { name: 'Alfa', type: 'standard', startingBudgetEur: 1000, territoryKm2: 12000 },
      { name: 'Beta', type: 'standard', startingBudgetEur: 1000, territoryKm2: 8050, color: '#123456' },
      { name: 'Savez', type: 'confederation', startingBudgetEur: 1000, memberStates: [
        { name: 'Gama', startingBudgetEur: 10, territoryKm2: 3000, contributionPercent: 10 },
        { name: 'Delta', startingBudgetEur: 10, territoryKm2: 2000, contributionPercent: 10 }
      ] }
    ],
    map: { seed: 'kreiranje', anchors: { s0: { x: 0.2, y: 0.5 }, s1: { x: 0.8, y: 0.5 } } }
  });
  const record = await getSimulationMapRecord(simulation.id);
  const byName = new Map(record.states.map((state) => [state.name, state]));
  const counts = countHolders(record.map);

  assert.equal(record.map.landCells.length, 120 + 81 + 30 + 20);
  assert.equal(counts.get(byName.get('Alfa').id), 120);
  assert.equal(counts.get(byName.get('Gama').id), 30);
  assert.equal(byName.get('Beta').color, '#123456');
  assert.equal(byName.get('Gama').confederationColor, byName.get('Savez').color);
  assert.deepEqual(record.map.holders, record.map.officials);
});

test('bitka na mapi zahteva deo granice i prenosi celije uz srafuru do mira', async () => {
  const { scenario, map } = await buildMappedScenario();
  await createArmyWithUnit(scenario.simulationId, scenario.defenderStateId, 'Rezerva', 'Rezervna brigada', [
    { name: 'Tenk R', category: 'tanks', attack: 5, defense: 5, health: 20, quantity: 2 }
  ]);
  await assert.rejects(() => createStandardBattle(scenario, { targetTerritory: 400, backlineTerritory: 400 }), /dio granice/);

  const anchor = findBorderPoint(map, scenario.attackerStateId, scenario.defenderStateId);
  await createStandardBattle(scenario, { targetTerritory: 400, backlineTerritory: 400, mapPlacement: { ...anchor, widthFactor: 1.4 } });
  let record = await getSimulationMapRecord(scenario.simulationId);
  assert.equal(record.battles.length, 1);
  assert.equal(record.battles[0].targetCells.length, 4);

  for (let turn = 0; turn < 12 && (await getWarDetailRecord(scenario.simulationId, scenario.warId)).activeBattles.length > 0; turn += 1) {
    await executeSimulationNextTurn(scenario.simulationId);
  }

  record = await getSimulationMapRecord(scenario.simulationId);
  const territories = new Map((await all('SELECT id, territories FROM simulation_states WHERE id IN (?, ?);', [
    scenario.attackerStateId, scenario.defenderStateId
  ])).map((row) => [Number(row.id), Number(row.territories)]));
  const counts = countHolders(record.map);
  assert.equal(counts.get(scenario.attackerStateId), territories.get(scenario.attackerStateId) / 100);
  const hatched = record.map.holders.filter((holder, local) => holder !== record.map.officials[local]).length;
  assert.equal(hatched, Math.abs(territories.get(scenario.attackerStateId) - 5000) / 100);
  assert.ok(hatched > 0);

  await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Povratak granica',
    scope: 'comprehensive',
    signatoryParticipantIds: [scenario.attackerParticipantId, scenario.defenderParticipantId],
    clauses: [{ type: 'territory_restoration' }]
  });
  record = await getSimulationMapRecord(scenario.simulationId);
  assert.deepEqual(record.map.holders, record.map.officials);
  assert.deepEqual(record.map.holders, map.holders);
});

test('mir sa prenosom teritorije odmah priznaje celije', async () => {
  const { scenario } = await buildMappedScenario();
  await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Ustupanje',
    scope: 'comprehensive',
    signatoryParticipantIds: [scenario.attackerParticipantId, scenario.defenderParticipantId],
    clauses: [{ type: 'territory_transfer', fromParticipantId: scenario.defenderParticipantId,
      toParticipantId: scenario.attackerParticipantId, amountKm2: 700 }]
  });
  const record = await getSimulationMapRecord(scenario.simulationId);
  assert.equal(countHolders(record.map).get(scenario.attackerStateId), 57);
  assert.deepEqual(record.map.holders, record.map.officials);
});

test('druga mapa za istu simulaciju nije dozvoljena', async () => {
  const { scenario } = await buildMappedScenario();
  await assert.rejects(() => createSimulationMapRecord(scenario.simulationId, { seed: 'drugi' }), /već ima mapu/);
});

test('pretvaranje u konfederaciju deli celije drzave na clanice', async () => {
  const simulation = await createSimulationRecord({
    name: 'Konfederacija mapa',
    startYear: 1990,
    states: [
      { name: 'Jedan', type: 'standard', startingBudgetEur: 1000, territoryKm2: 10000 },
      { name: 'Dva', type: 'standard', startingBudgetEur: 1000, territoryKm2: 6000 }
    ],
    map: { seed: 'konfederacija' }
  });
  const stateId = simulation.states.find((state) => state.name === 'Jedan').id;
  const nationalityId = simulation.nationalities[0].id;
  await updateSimulationStateRecord(simulation.id, stateId, {
    name: 'Savez Jedan',
    type: 'confederation',
    conversionMembers: [
      { name: 'Sever', nationalityId, startingBudgetEur: 10, territoryKm2: 7000, contributionPercent: 10 },
      { name: 'Jug', nationalityId, startingBudgetEur: 10, territoryKm2: 3000, contributionPercent: 10 }
    ],
    conversionMapAnchors: { m0: { x: 0.5, y: 0.1 }, m1: { x: 0.5, y: 0.9 } }
  });
  const record = await getSimulationMapRecord(simulation.id);
  const byName = new Map(record.states.map((state) => [state.name, state]));
  const counts = countHolders(record.map);
  assert.equal(counts.get(byName.get('Sever').id), 70);
  assert.equal(counts.get(byName.get('Jug').id), 30);
  assert.equal(counts.get(stateId), undefined);
  assert.deepEqual(record.map.holders, record.map.officials);
});

test.after(() => removeTemporaryDatabase());

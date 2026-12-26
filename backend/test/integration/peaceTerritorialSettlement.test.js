import assert from 'node:assert/strict';
import test from 'node:test';
import { all, run } from '../helpers/economyTestHarness.js';

const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { createPeaceAgreementRecord, createWarRecord } = await import('../../src/services/simulationWarService.js');
const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { createMapDomain } = await import('../../src/models/simulationMapModel.js');

const STATES = [
  { name: 'Zapad', type: 'standard', startingBudgetEur: 1000, territoryKm2: 30000 },
  { name: 'Istok', type: 'standard', startingBudgetEur: 1000, territoryKm2: 30000 },
  { name: 'Sused', type: 'standard', startingBudgetEur: 1000, territoryKm2: 10000 }
];

async function territoryOf(stateId) {
  const [row] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [stateId]);
  return Number(row.territories);
}

function borderLocals(map, domain, fromId, toId) {
  return map.holders.map((holder, local) => {
    if (holder !== fromId) return -1;
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor >= 0 && map.holders[neighbor] === toId) return local;
    }
    return -1;
  }).filter((local) => local >= 0);
}

// Zapad drzi tri granicne celije Istoka (okupacija iz rata), km2 prate drzanje.
// Opcije: istokHolds - broj granicnih celija Zapada koje drzi Istok; allyCell - Zapad drzi celiju Suseda.
async function setupOccupation(name, { istokHolds = 0, allyCell = false } = {}) {
  const simulation = await createSimulationRecord({ name, startYear: 2030, states: STATES, map: { seed: name, anchors: {} } });
  const simulationId = Number(simulation.id);
  const ids = Object.fromEntries(
    (await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId])).map((row) => [row.name, Number(row.id)])
  );
  const map = await findSimulationMap(simulationId);
  const domain = createMapDomain(map);
  const occupied = borderLocals(map, domain, ids.Istok, ids.Zapad).slice(0, 3);
  const counter = borderLocals(map, domain, ids.Zapad, ids.Istok).slice(0, istokHolds);
  occupied.forEach((local) => {
    map.holders[local] = ids.Zapad;
  });
  counter.forEach((local) => {
    map.holders[local] = ids.Istok;
  });
  const allyLocal = allyCell ? map.holders.findIndex((holder) => holder === ids.Sused) : -1;
  if (allyLocal >= 0) map.holders[allyLocal] = ids.Zapad;
  await saveMapOwnership(map);
  const km2 = (occupied.length - counter.length) * map.cellKm2;
  const allyKm2 = allyLocal >= 0 ? map.cellKm2 : 0;
  await run('UPDATE simulation_states SET territories = territories + ? WHERE id = ?;', [km2 + allyKm2, ids.Zapad]);
  await run('UPDATE simulation_states SET territories = territories - ? WHERE id = ?;', [km2, ids.Istok]);
  await run('UPDATE simulation_states SET territories = territories - ? WHERE id = ?;', [allyKm2, ids.Sused]);

  await createWarRecord(simulationId, {
    name: 'Rat', sideAName: 'Zapad', sideBName: 'Istok', sideAParticipantIds: [ids.Zapad, ids.Sused], sideBParticipantIds: [ids.Istok]
  });
  const [war] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]);
  const participants = await all('SELECT id, state_id FROM simulation_war_participants WHERE war_id = ?;', [war.id]);
  const participantOf = (stateId) => Number(participants.find((row) => Number(row.state_id) === stateId).id);
  return { simulationId, warId: Number(war.id), ids, occupied, counter, allyLocal, km2, cellKm2: map.cellKm2, participantOf };
}

function peacePayload(scenario, extra = {}) {
  return {
    name: 'Mir',
    scope: 'comprehensive',
    signatoryParticipantIds: [scenario.participantOf(scenario.ids.Zapad), scenario.participantOf(scenario.ids.Istok)],
    territorialPrinciple: 'uti_possidetis',
    ...extra
  };
}

test('uti possidetis priznaje okupirane celije drzaocu i belezi zonu', async () => {
  const scenario = await setupOccupation('mir-uti');
  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, peacePayload(scenario));
  const map = await findSimulationMap(scenario.simulationId);

  assert.equal(detail.peaceAgreements[0].zoneSettlements.length, 1);
  assert.deepEqual(scenario.occupied.map((local) => map.officials[local]), scenario.occupied.map(() => scenario.ids.Zapad));
  assert.equal(await territoryOf(scenario.ids.Zapad), 30000 + scenario.km2);
  const [agreement] = detail.peaceAgreements;
  assert.equal(agreement.territorialPrinciple, 'uti_possidetis');
  assert.equal(agreement.zoneSettlements.length, 1);
  assert.equal(agreement.zoneSettlements[0].decision, 'annex');
  assert.equal(agreement.zoneSettlements[0].cellCount, 3);
});

test('status quo ante vraca okupirane celije i km2 zvanicnoj drzavi', async () => {
  const scenario = await setupOccupation('mir-sqa');
  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId,
    peacePayload(scenario, { territorialPrinciple: 'status_quo_ante' }));
  const map = await findSimulationMap(scenario.simulationId);

  assert.deepEqual(scenario.occupied.map((local) => map.holders[local]), scenario.occupied.map(() => scenario.ids.Istok));
  assert.equal(await territoryOf(scenario.ids.Zapad), 30000);
  assert.equal(await territoryOf(scenario.ids.Istok), 30000);
  assert.equal(detail.peaceAgreements[0].zoneSettlements[0].amountKm2, scenario.km2);
});

test('odluka za zonu preklapa princip sporazuma', async () => {
  const scenario = await setupOccupation('mir-odluka');
  await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, peacePayload(scenario, {
    territorialPrinciple: 'uti_possidetis',
    occupationDecisions: [{ holderStateId: scenario.ids.Zapad, officialStateId: scenario.ids.Istok, decision: 'return' }]
  }));
  const map = await findSimulationMap(scenario.simulationId);
  assert.deepEqual(scenario.occupied.map((local) => map.holders[local]), scenario.occupied.map(() => scenario.ids.Istok));
});

test('korekcija izborom celija prenosi bas te celije i racuna km2', async () => {
  const scenario = await setupOccupation('mir-celije');
  const before = await findSimulationMap(scenario.simulationId);
  const domain = createMapDomain(before);
  const chosen = borderLocals(before, domain, scenario.ids.Istok, scenario.ids.Zapad)
    .filter((local) => !scenario.occupied.includes(local)).slice(0, 2);
  const cells = chosen.map((local) => Number(before.landCells[local]));

  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, peacePayload(scenario, {
    clauses: [{ type: 'territory_transfer', fromParticipantId: scenario.participantOf(scenario.ids.Istok),
      toParticipantId: scenario.participantOf(scenario.ids.Zapad), mapCells: cells }]
  }));
  const map = await findSimulationMap(scenario.simulationId);
  const clause = detail.peaceAgreements[0].clauses[0];

  assert.deepEqual(chosen.map((local) => [map.holders[local], map.officials[local]]), chosen.map(() => [scenario.ids.Zapad, scenario.ids.Zapad]));
  assert.equal(clause.amountKm2, 2 * scenario.cellKm2);
  assert.equal(clause.selectionMode, 'cells');
  assert.deepEqual(clause.territoryMovements[0].mapCells, cells);
});

test('izbor celija koji nije povezan sa primaocem odbija ceo sporazum', async () => {
  const scenario = await setupOccupation('mir-enklava');
  const map = await findSimulationMap(scenario.simulationId);
  const domain = createMapDomain(map);
  const border = new Set(borderLocals(map, domain, scenario.ids.Istok, scenario.ids.Zapad));
  const inland = map.holders.findIndex((holder, local) => holder === scenario.ids.Istok && !border.has(local)
    && [0, 1, 2, 3, 4, 5].every((direction) => {
      const neighbor = domain.neighbors[local * 6 + direction];
      return neighbor < 0 || map.holders[neighbor] === scenario.ids.Istok;
    }));

  await assert.rejects(() => createPeaceAgreementRecord(scenario.simulationId, scenario.warId, peacePayload(scenario, {
    clauses: [{ type: 'territory_transfer', fromParticipantId: scenario.participantOf(scenario.ids.Istok),
      toParticipantId: scenario.participantOf(scenario.ids.Zapad), mapCells: [Number(map.landCells[inland])] }]
  })), /povezane sa teritorijom primaoca/);
  const [war] = await all('SELECT status FROM simulation_wars WHERE id = ?;', [scenario.warId]);
  assert.equal(war.status, 'active');
});

test('razgranicenje razmenom: obe strane vracaju isto, Zapad zadrzava razliku', async () => {
  const scenario = await setupOccupation('mir-razmena', { istokHolds: 2 });
  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId,
    peacePayload(scenario, { territorialPrinciple: 'exchange' }));
  const map = await findSimulationMap(scenario.simulationId);
  const zones = detail.peaceAgreements[0].zoneSettlements;

  assert.deepEqual(scenario.counter.map((local) => map.holders[local]), scenario.counter.map(() => scenario.ids.Zapad));
  assert.equal(scenario.occupied.filter((local) => map.holders[local] === scenario.ids.Istok).length, 2);
  assert.equal(scenario.occupied.filter((local) => map.officials[local] === scenario.ids.Zapad).length, 1);
  assert.equal(await territoryOf(scenario.ids.Zapad), 30000 + scenario.cellKm2);
  assert.equal(zones.filter((zone) => zone.decision === 'return').reduce((sum, zone) => sum + zone.cellCount, 0), 4);
  assert.equal(detail.peaceAgreements[0].territorialPrinciple, 'exchange');
});

test('teritorija saveznika koju drzi saveznik automatski se vraca pri miru', async () => {
  const scenario = await setupOccupation('mir-saveznik', { allyCell: true });
  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId,
    peacePayload(scenario, { territorialPrinciple: 'uti_possidetis' }));
  const map = await findSimulationMap(scenario.simulationId);
  const allyZone = detail.peaceAgreements[0].zoneSettlements.find((zone) => zone.kind === 'ally_return');

  assert.equal(map.holders[scenario.allyLocal], scenario.ids.Sused);
  assert.equal(await territoryOf(scenario.ids.Sused), 10000);
  assert.equal(allyZone.amountKm2, scenario.cellKm2);
});

test('rucno razgranicenje vraca izabrane celije, a nerasporedjene priznaje drzaocu', async () => {
  const scenario = await setupOccupation('mir-rucno');
  const before = await findSimulationMap(scenario.simulationId);
  const [returned, kept] = [scenario.occupied[0], scenario.occupied[1]].map((local) => Number(before.landCells[local]));
  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, peacePayload(scenario, {
    territorialPrinciple: 'manual',
    occupationDecisions: [{ holderStateId: scenario.ids.Zapad, officialStateId: scenario.ids.Istok, returnCells: [returned], keepCells: [kept] }]
  }));
  const map = await findSimulationMap(scenario.simulationId);

  assert.equal(map.holders[scenario.occupied[0]], scenario.ids.Istok);
  assert.deepEqual(scenario.occupied.slice(1).map((local) => map.officials[local]), [scenario.ids.Zapad, scenario.ids.Zapad]);
  assert.equal(await territoryOf(scenario.ids.Istok), 30000 - 2 * scenario.cellKm2);
  assert.equal(detail.peaceAgreements[0].territorialPrincipleLabel, 'Ručno razgraničenje na mapi');
});

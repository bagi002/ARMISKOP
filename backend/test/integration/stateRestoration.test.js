import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';

const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { syncSimulationCitiesInTransaction } = await import('../../src/repositories/simulationCitySeedRepository.js');
const { createWarRecord, createPeaceAgreementRecord } = await import('../../src/services/simulationWarService.js');

async function setupExileWar() {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const map = await findSimulationMap(simulationId);
  map.holders = map.holders.map((holder) => (holder === jugId ? severId : holder));
  await saveMapOwnership(map);
  await syncSimulationCitiesInTransaction(simulationId);
  const wars = await createWarRecord(simulationId, {
    name: 'Rat', sideAName: 'Sever', sideBName: 'Jug', sideAParticipantIds: [severId], sideBParticipantIds: [jugId]
  });
  const warId = wars.wars?.[0]?.id ?? Number((await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]))[0].id);
  const participants = await all('SELECT id, state_id FROM simulation_war_participants WHERE war_id = ?;', [warId]);
  const participantOf = (stateId) => Number(participants.find((row) => Number(row.state_id) === stateId).id);
  return { simulationId, severId, jugId, warId, severParticipant: participantOf(severId), jugParticipant: participantOf(jugId) };
}

// Grad Severa i njegovi susedi koje Sever drzi (povezana celina).
async function pickRestorationCells(simulationId, severId) {
  const map = await findSimulationMap(simulationId);
  const [city] = await all('SELECT map_cell FROM simulation_cities WHERE state_id = ? ORDER BY population DESC LIMIT 1;', [severId]);
  const { createMapDomain } = await import('../../src/models/simulationMapModel.js');
  const domain = createMapDomain(map);
  const center = domain.localByCell.get(Number(city.map_cell));
  const locals = [center];
  for (let direction = 0; direction < 6; direction += 1) {
    const neighbor = domain.neighbors[center * 6 + direction];
    if (neighbor >= 0 && map.holders[neighbor] === severId) locals.push(neighbor);
  }
  return { cells: locals.map((local) => Number(domain.cells[local])), cityCell: Number(city.map_cell) };
}

test('odredba "Obnova drzave" vraca drzavu bez teritorije na izabrane celije, sa glavnim gradom', async () => {
  const { simulationId, severId, jugId, warId, severParticipant, jugParticipant } = await setupExileWar();
  const { cells, cityCell } = await pickRestorationCells(simulationId, severId);

  await createPeaceAgreementRecord(simulationId, warId, {
    name: 'Mir', type: 'comprehensive', territorialPrinciple: 'uti_possidetis',
    signatoryParticipantIds: [severParticipant, jugParticipant],
    clauses: [{ type: 'state_restoration', fromParticipantId: severParticipant, restoredStateId: jugId, mapCells: cells }]
  });

  const map = await findSimulationMap(simulationId);
  const restoredLocals = map.landCells.map((cell, local) => (cells.includes(Number(cell)) ? local : -1)).filter((local) => local >= 0);
  assert.ok(restoredLocals.every((local) => map.holders[local] === jugId && map.officials[local] === jugId));
  const [capital] = await all('SELECT map_cell, is_capital FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [jugId]);
  assert.equal(Number(capital.map_cell), cityCell);
  const [clause] = await all("SELECT clause_kind, amount FROM simulation_war_peace_clauses WHERE clause_kind = 'state_restoration';");
  assert.ok(Number(clause.amount) > 0);
});

test('obnova se odbija za drzavu koja ima teritoriju', async () => {
  const { simulationId, severId, warId, severParticipant, jugParticipant } = await setupExileWar();
  const { cells } = await pickRestorationCells(simulationId, severId);
  await assert.rejects(createPeaceAgreementRecord(simulationId, warId, {
    name: 'Mir', type: 'comprehensive', territorialPrinciple: 'uti_possidetis',
    signatoryParticipantIds: [severParticipant, jugParticipant],
    clauses: [{ type: 'state_restoration', fromParticipantId: jugParticipant, restoredStateId: severId, mapCells: cells }]
  }), (error) => ['restored_state_has_territory', 'state_restoration_not_donor', 'restored_state_is_donor'].includes(error.code));
});

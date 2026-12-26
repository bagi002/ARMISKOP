import assert from 'node:assert/strict';
import test from 'node:test';
import { OCCUPIED_CITY_INCOME_PENALTY, resolveCityIncome } from '../../../shared/economy/index.js';
import { all, createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';

const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');
const { changeStateCapital } = await import('../../src/services/simulationStateActionService.js');
const { loadStateTurnIncomes } = await import('../../src/repositories/simulationStateIncomeRepository.js');
const { syncSimulationCitiesInTransaction } = await import('../../src/repositories/simulationCitySeedRepository.js');
const { applyTurnEconomyMutations } = await import('../../src/repositories/simulationEconomyTurnRepository.js');

async function findCapital(stateId) {
  const [row] = await all('SELECT id, map_cell, population FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [stateId]);
  return { id: Number(row.id), cell: Number(row.map_cell), population: Number(row.population) };
}

// holders = ko stvarno drzi celiju (rat); officials = zvanicna granica (mir).
async function setCellOwner(simulationId, cell, stateId, { official = false } = {}) {
  const map = await findSimulationMap(simulationId);
  const local = map.landCells.findIndex((candidate) => Number(candidate) === cell);
  map.holders[local] = stateId;
  if (official) map.officials[local] = stateId;
  await saveMapOwnership(map);
}

async function setupOccupiedCapital() {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const capital = await findCapital(severId);
  const incomesBefore = (await loadStateTurnIncomes(simulationId)).incomes;
  await setCellOwner(simulationId, capital.cell, jugId);
  return { simulationId, severId, jugId, capital, incomesBefore };
}

function cityIncome(population) {
  const income = resolveCityIncome(population, []);
  return income.taxIncome + income.factoryIncome;
}

test('okupiran grad prelazi napadacu kao okupiran, a branilac dobija novi glavni grad', async () => {
  const { simulationId, severId, jugId, capital } = await setupOccupiedCapital();

  const sever = await getSimulationStateRecord(simulationId, severId);
  const jug = await getSimulationStateRecord(simulationId, jugId);
  const occupied = jug.cities.find((city) => city.id === capital.id);

  assert.equal(sever.cities.some((city) => city.id === capital.id), false);
  assert.ok(sever.state.capital && sever.state.capital.id !== capital.id);
  assert.equal(occupied.isOccupied, true);
  assert.equal(occupied.isCapital, false);
  assert.equal(occupied.occupiedFromStateId, severId);
  assert.equal(occupied.occupiedFromStateName, 'Sever');
  assert.notEqual(jug.state.capital.id, capital.id);
  assert.equal(jug.state.occupiedCityCount, 1);
});

test('napadac dobija prihod okupiranog grada umanjen 70%, a branilac nista', async () => {
  const { simulationId, severId, jugId, capital, incomesBefore } = await setupOccupiedCapital();
  const full = cityIncome(capital.population);
  await syncSimulationCitiesInTransaction(simulationId);
  const incomes = (await loadStateTurnIncomes(simulationId)).incomes;

  assert.ok(Math.abs(incomes.get(severId).grossIncome - (incomesBefore.get(severId).grossIncome - full)) < 1e-6);
  // Okupirana celija ne donosi prihod od teritorije (REQ-SW-216).
  const { cellKm2 } = await findSimulationMap(simulationId);
  const occupiedCellIncome = Math.min(cellKm2, incomesBefore.get(jugId).territoryIncome / 2) * 2;
  assert.ok(Math.abs(incomes.get(jugId).grossIncome
    - (incomesBefore.get(jugId).grossIncome + full * (1 - OCCUPIED_CITY_INCOME_PENALTY) - occupiedCellIncome)) < 1e-6);

  const [budgetBefore] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [jugId]);
  await applyTurnEconomyMutations(simulationId, 1);
  const [budgetAfter] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [jugId]);
  const [city] = await all('SELECT last_tax_income FROM simulation_cities WHERE id = ?;', [capital.id]);
  const jugCitiesIncome = incomesBefore.get(jugId).taxIncome + incomesBefore.get(jugId).factoryIncome;
  assert.ok(Math.abs(Number(budgetAfter.starting_budget) - Number(budgetBefore.starting_budget) - (jugCitiesIncome + full * 0.3)) < 1e-6);
  assert.ok(Math.abs(Number(city.last_tax_income) - resolveCityIncome(capital.population, []).taxIncome * 0.3) < 1e-6);
});

test('okupiran grad ne moze biti glavni grad napadaca', async () => {
  const { simulationId, jugId, capital } = await setupOccupiedCapital();
  await getSimulationStateRecord(simulationId, jugId);

  await assert.rejects(changeStateCapital(simulationId, jugId, { cityId: capital.id }), { code: 'city_occupied' });
});

test('posle mira grad postaje punopravno vlasnistvo napadaca sa punim prihodom', async () => {
  const { simulationId, jugId, capital } = await setupOccupiedCapital();
  await setCellOwner(simulationId, capital.cell, jugId, { official: true });

  const jug = await getSimulationStateRecord(simulationId, jugId);
  const city = jug.cities.find((candidate) => candidate.id === capital.id);

  assert.equal(city.isOccupied, false);
  assert.equal(city.projectedTaxIncome + city.projectedFactoryIncome, cityIncome(capital.population));
});

test('branilac koji povrati grad ponovo ga ima punopravno i vraca status prestonice', async () => {
  const { simulationId, severId, capital } = await setupOccupiedCapital();
  await getSimulationStateRecord(simulationId, severId);
  await setCellOwner(simulationId, capital.cell, severId);

  const sever = await getSimulationStateRecord(simulationId, severId);
  const city = sever.cities.find((candidate) => candidate.id === capital.id);

  assert.equal(city.isOccupied, false);
  assert.equal(city.isCapital, true);
  assert.equal(sever.state.capital.id, capital.id);
});

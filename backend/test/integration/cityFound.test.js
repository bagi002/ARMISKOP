import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';
import { createFoundedCity } from '../../src/repositories/simulationCityFoundRepository.js';
import { getSimulationMapRecord } from '../../src/services/simulationMapService.js';

test('osnivanje grada: prazna drzana celija, 0 stanovnika (REQ-SW-542)', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  const record = await getSimulationMapRecord(simulationId);
  const cityCells = new Set(record.cities.map((city) => Number(city.cell)));
  const empty = record.map.landCells.find((cell, local) => (
    Number(record.map.holders[local]) === Number(stateId) && !cityCells.has(Number(cell))
  ));
  assert.ok(empty !== undefined, 'treba prazna ćelija Severa');

  const founded = await createFoundedCity(simulationId, stateId, { name: 'Nova Tvrdjava', cell: Number(empty) });
  assert.equal(founded.name, 'Nova Tvrdjava');
  assert.equal(founded.cell, Number(empty));

  const [row] = await all(
    'SELECT name, map_cell, population, infrastructure, is_capital FROM simulation_cities WHERE id = ?;',
    [founded.cityId]
  );
  assert.equal(row.name, 'Nova Tvrdjava');
  assert.equal(Number(row.map_cell), Number(empty));
  assert.equal(Number(row.population), 0);
  assert.equal(Number(row.infrastructure), 0);

  await assert.rejects(
    () => createFoundedCity(simulationId, stateId, { name: 'Drugi', cell: Number(empty) }),
    /već postoji grad/
  );
});

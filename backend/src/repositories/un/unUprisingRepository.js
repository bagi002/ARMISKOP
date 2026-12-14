import { all } from '../../config/database.js';
import { parseJson } from '../../models/simulationMapModel.js';
import { findSimulationMapForEconomy } from '../simulationMapRepository.js';

async function findUnUprising(simulationId, warId) {
  const [row] = await all(
    'SELECT state_id, city_ids FROM simulation_uprisings WHERE simulation_id = ? AND war_id = ? LIMIT 1;',
    [simulationId, warId]
  );
  return row ? { rebelId: Number(row.state_id), cityIds: parseJson(row.city_ids, []) } : null;
}

async function isProtectedUprisingBattle(simulationId, uprising, defenderId, targetCells) {
  const map = await findSimulationMapForEconomy(simulationId);
  if (!map) return true;
  if (!targetCells.length) return false;
  const cells = new Set(targetCells);
  const protectedCells = new Set();
  map.landCells.forEach((cell, local) => {
    if (cells.has(cell) && map.officials[local] === defenderId) protectedCells.add(cell);
  });
  const cities = await all('SELECT id, map_cell FROM simulation_cities WHERE simulation_id = ? AND map_cell IS NOT NULL;', [simulationId]);
  const defendedCities = cities.filter(({ map_cell }) => cells.has(map_cell));
  const seededCities = new Set(defenderId === uprising.rebelId ? uprising.cityIds : []);
  const protectsCity = ({ id, map_cell }) => protectedCells.has(map_cell) || seededCities.has(id);
  return (protectedCells.size > 0 || defendedCities.some(protectsCity)) && defendedCities.every(protectsCity);
}

export { findUnUprising, isProtectedUprisingBattle };

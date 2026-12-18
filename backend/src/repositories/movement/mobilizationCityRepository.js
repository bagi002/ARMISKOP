import { all } from '../../config/database.js';
import { listMobilizationCities } from '../../../../shared/movement/index.js';
import { resolveCityOfficialStateId } from '../../models/simulationCityOccupationModel.js';
import { findSimulationMap } from '../simulationMapRepository.js';
import { loadMovementRelations } from './movementRelationsRepository.js';

// Gradovi mobilizacije vojske (Issue #427, REQ-SW-941, REQ-SW-942).
function toMobilizationCity(map, row) {
  return {
    id: Number(row.id), name: row.name, cell: Number(row.map_cell), stateId: Number(row.state_id),
    officialStateId: resolveCityOfficialStateId(map, { cell: row.map_cell }),
    isCapital: Number(row.is_capital) === 1, population: Number(row.population) || 0
  };
}

// Konfederacija: gradovi clanica sa kojima nije u ratu; ostale drzave samo svoji gradovi.
async function loadOwnStateIds(simulationId, state) {
  if (Number(state.is_confederation) !== 1) return [Number(state.id)];
  const { relations } = await loadMovementRelations(simulationId);
  const enemies = new Set((relations.enemies[String(state.id)] ?? []).map(Number));
  return (relations.ownStates[String(state.id)] ?? [Number(state.id)]).map(Number).filter((id) => !enemies.has(id));
}

// Dozvoljeni gradovi vojske; UN zadrzava svoje pravilo i nema izbor grada, kao ni vlada u egzilu (ne drzi nijedan grad).
async function loadArmyMobilization(simulationId, armyId, knownMap = null) {
  const [state] = await all(
    `SELECT s.id, COALESCE(s.is_confederation, 0) AS is_confederation, COALESCE(s.is_un_entity, 0) AS is_un
     FROM simulation_armies a INNER JOIN simulation_states s ON s.id = a.state_id WHERE a.simulation_id = ? AND a.id = ?;`,
    [simulationId, armyId]
  );
  if (!state || Number(state.is_un) === 1) return [];
  const map = knownMap ?? await findSimulationMap(simulationId);
  if (!map) return [];
  const rows = await all(
    'SELECT id, state_id, name, map_cell, is_capital, population FROM simulation_cities WHERE simulation_id = ? ORDER BY id ASC;',
    [simulationId]
  );
  return listMobilizationCities(rows.map((row) => toMobilizationCity(map, row)), {
    stateId: Number(state.id), ownStateIds: await loadOwnStateIds(simulationId, state),
    holderByCell: new Map(map.landCells.map((cell, local) => [Number(cell), Number(map.holders[local])]))
  });
}

// Celija grada koji je igrac izabrao; null kada izbora nema (podrazumijevani grad).
async function resolveMobilizationCell(simulationId, armyId, cityId) {
  if (cityId === null || cityId === undefined) return null;
  const cities = await loadArmyMobilization(simulationId, armyId);
  const city = cities.find((entry) => entry.id === Number(cityId));
  if (city) return city.cell;
  const [row] = await all('SELECT name FROM simulation_cities WHERE simulation_id = ? AND id = ?;', [simulationId, cityId]);
  if (!row) throw new Error('Grad za mobilizaciju nije pronadjen u ovoj simulaciji.');
  throw new Error(`Jedinica se ne moze mobilisati u gradu ${row.name}: grad mora zvanicno pripadati drzavi i biti pod njenom kontrolom (bez okupacije).`);
}

export { loadArmyMobilization, resolveMobilizationCell };

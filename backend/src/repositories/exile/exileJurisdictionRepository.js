import { all } from '../../config/database.js';
import { resolveExileJurisdictions } from '../../../../shared/economy/index.js';
import { resolveExileStateIds } from '../../models/simulationCityEconomyModel.js';
import { loadStateNationalityMap } from '../nationality/nationalityCatalogRepository.js';
import { loadCityCompositions } from '../simulationCityNationalityRepository.js';
import { findSimulationMap } from '../simulationMapRepository.js';
import { cachedTurnLoad } from '../../config/turnReadCache.js';

// Jurisdikcija vlada u egzilu (REQ-SW-697): Map(exileStateId -> stateId | null) i skup vlada u egzilu.
async function loadExileJurisdictions(simulationId, loadedMap = undefined) {
  if (loadedMap !== undefined) return readExileJurisdictions(simulationId, loadedMap);
  return cachedTurnLoad(`exileJurisdictions:${simulationId}`, async () =>
    readExileJurisdictions(simulationId, await findSimulationMap(simulationId)));
}

async function readExileJurisdictions(simulationId, map) {
  if (!map) return { exileStateIds: new Set(), jurisdictionOf: new Map() };
  const stateRows = await all(
    `SELECT id FROM simulation_states
     WHERE simulation_id = ? AND is_confederation = 0 AND COALESCE(is_un_entity, 0) = 0 AND absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  const stateIds = stateRows.map((row) => Number(row.id));
  const exileStateIds = resolveExileStateIds(stateIds, map.holders);
  if (exileStateIds.size === 0) return { exileStateIds, jurisdictionOf: new Map() };
  const [kinRows, cityRows, nationalityByState, compositions] = await Promise.all([
    all('SELECT movement_state_id, host_state_id FROM simulation_kin_movements WHERE simulation_id = ?;', [simulationId]),
    all('SELECT id, state_id FROM simulation_cities WHERE simulation_id = ?;', [simulationId]),
    loadStateNationalityMap(simulationId),
    loadCityCompositions(simulationId)
  ]);
  const kinHosts = new Map(kinRows.filter((row) => row.host_state_id !== null)
    .map((row) => [Number(row.movement_state_id), Number(row.host_state_id)]));
  const jurisdictionOf = resolveExileJurisdictions({
    exileIds: exileStateIds,
    nationalityByState,
    kinHosts,
    cities: cityRows.map((row) => ({ id: Number(row.id), stateId: Number(row.state_id) })),
    compositions,
    regularIds: new Set(stateIds.filter((id) => !exileStateIds.has(id)))
  });
  return { exileStateIds, jurisdictionOf };
}

// Jurisdikcija jedne drzave ili null (drzava nije u egzilu ili nema jurisdikciju).
async function findExileJurisdiction(simulationId, stateId, loadedMap = undefined) {
  const { jurisdictionOf } = await loadExileJurisdictions(simulationId, loadedMap);
  return jurisdictionOf.get(Number(stateId)) ?? null;
}

export { findExileJurisdiction, loadExileJurisdictions };

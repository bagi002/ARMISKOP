import path from 'path';
import { mkdir } from 'fs/promises';
import { getDatabasePath, run } from '../config/database.js';
import { findSimulationById } from '../repositories/simulationReadRepository.js';
import { findSimulationMap } from '../repositories/simulationMapRepository.js';
import { createMapForExistingSimulation } from '../repositories/simulationMapLegacyRepository.js';
import {
  listActiveMapBattleRows,
  listCityMajorityNationalities,
  listMapStateRows,
  mapBattleRow
} from '../repositories/simulationMapReadRepository.js';
import { mapStatesForMap } from '../models/simulationMapStatePolicy.js';
import { listSimulationCities } from '../repositories/simulationCityRepository.js';
import { listActiveDemilitarizedZones } from '../repositories/simulationPeaceObligationRepository.js';
import { syncSimulationCitiesInTransaction } from '../repositories/simulationCitySeedRepository.js';
import { listNationalities } from '../repositories/nationality/nationalityCatalogRepository.js';
import { runExclusive } from '../middleware/writeMutex.js';
import { notFoundError } from './warErrors.js';
import { normalizeAnchors, normalizeColorMap, normalizeSeed } from './simulationMapPayload.js';
import { parsePositiveInteger } from './simulationStatePayload.js';
import { buildVisibleMapUnits } from './movement/mapUnitsService.js';
import { listAirBases } from '../repositories/airBases/airBaseRepository.js';
import { loadBattleRules } from '../repositories/contactBattles/battleRulesRepository.js';
import { applyViewerFog } from './maps/mapFogService.js';

async function loadSimulationOrThrow(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const simulation = await findSimulationById(simulationId);
  if (!simulation) throw notFoundError('Simulacija nije pronadjena.', 'simulation_not_found');
  return simulationId;
}

function publicMap(map) {
  if (!map) return null;
  return {
    seed: map.seed,
    generatorVersion: map.generatorVersion,
    cellKm2: map.cellKm2,
    cols: map.cols,
    rows: map.rows,
    landCells: map.landCells,
    holders: map.holders,
    officials: map.officials,
    anchors: map.anchors,
    decor: map.decor ?? null,
    version: map.version
  };
}

function publicMapCity(city, majorityByCity) {
  return {
    id: city.id,
    name: city.name,
    stateId: city.stateId,
    cell: city.cell,
    isCapital: city.isCapital,
    population: city.population,
    // REQ-SW-691: vecinska nacionalnost za etnicki mod mape.
    majorityNationalityId: majorityByCity.get(Number(city.id)) ?? null
  };
}

// viewer.playerId (REQ-SW-616): igrac kojem se primjenjuje magla rata u SP/MP.
async function getSimulationMapRecord(simulationIdValue, viewer = {}) {
  const simulationId = await loadSimulationOrThrow(simulationIdValue);
  await runExclusive(() => syncSimulationCitiesInTransaction(simulationId));
  const [map, stateRows, battleRows, cities, demilitarizedZones, majorityRows, nationalities] = [
    await findSimulationMap(simulationId),
    await listMapStateRows(simulationId),
    await listActiveMapBattleRows(simulationId),
    await listSimulationCities(simulationId),
    await listActiveDemilitarizedZones(simulationId),
    await listCityMajorityNationalities(simulationId),
    await listNationalities(simulationId)
  ];
  const majorityByCity = new Map(
    majorityRows.map((row) => [Number(row.city_id), Number(row.nationality_id)])
  );

  const record = {
    map: publicMap(map),
    states: mapStatesForMap(stateRows),
    battles: map ? battleRows.map(mapBattleRow) : [],
    cities: map ? cities.map((city) => publicMapCity(city, majorityByCity)) : [],
    nationalities: nationalities.map((entry) => ({
      id: entry.id,
      name: entry.name,
      color: entry.color
    })),
    demilitarizedZones: map ? demilitarizedZones : [],
    // Jedinice na mapi (REQ-SW-351); grad i drzava se vide uz njih.
    units: map ? await buildVisibleMapUnits(simulationId) : [],
    // Vazduhoplovne baze i pravila bitaka (REQ-SW-357, REQ-SW-358): radijusi i domet na mapi.
    airBases: map ? await listAirBases(simulationId) : [],
    battleRules: await loadBattleRules(simulationId)
  };
  return applyViewerFog(simulationId, record, viewer.playerId ?? null);
}

async function backupDatabaseBeforeMap(simulationId) {
  const databasePath = getDatabasePath();
  const backupDirectory = path.join(path.dirname(databasePath), 'backups');
  await mkdir(backupDirectory, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDirectory, `before-map-simulation-${simulationId}-${timestamp}.sqlite`);
  await run('VACUUM INTO ?;', [backupPath]);
  return backupPath;
}

async function createSimulationMapRecord(simulationIdValue, payload) {
  const simulationId = await loadSimulationOrThrow(simulationIdValue);
  const seed = normalizeSeed(payload?.seed);
  const anchors = normalizeAnchors(payload?.anchors);
  const colors = normalizeColorMap(payload?.colors);
  const backupPath = await backupDatabaseBeforeMap(simulationId);
  await createMapForExistingSimulation(simulationId, { seed, anchors, colors });
  return { ...(await getSimulationMapRecord(simulationId)), backupFile: path.basename(backupPath) };
}

export { createSimulationMapRecord, getSimulationMapRecord };

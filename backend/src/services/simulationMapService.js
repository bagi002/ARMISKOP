import path from 'path';
import { mkdir } from 'fs/promises';
import { getDatabasePath, run } from '../config/database.js';
import { findSimulationById } from '../repositories/simulationReadRepository.js';
import { findSimulationMap } from '../repositories/simulationMapRepository.js';
import { createMapForExistingSimulation } from '../repositories/simulationMapLegacyRepository.js';
import { listActiveMapBattleRows, listMapStateRows, mapBattleRow } from '../repositories/simulationMapReadRepository.js';
import { mapStatesForMap } from '../models/simulationMapStatePolicy.js';
import { listSimulationCities } from '../repositories/simulationCityRepository.js';
import { listActiveDemilitarizedZones } from '../repositories/simulationPeaceObligationRepository.js';
import { syncSimulationCitiesInTransaction } from '../repositories/simulationCitySeedRepository.js';
import { notFoundError } from './warErrors.js';
import { normalizeAnchors, normalizeColorMap, normalizeSeed } from './simulationMapPayload.js';
import { parsePositiveInteger } from './simulationStatePayload.js';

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
    version: map.version
  };
}

function publicMapCity(city) {
  return {
    id: city.id,
    name: city.name,
    stateId: city.stateId,
    cell: city.cell,
    isCapital: city.isCapital,
    population: city.population
  };
}

async function getSimulationMapRecord(simulationIdValue) {
  const simulationId = await loadSimulationOrThrow(simulationIdValue);
  await syncSimulationCitiesInTransaction(simulationId);
  const [map, stateRows, battleRows, cities, demilitarizedZones] = [
    await findSimulationMap(simulationId),
    await listMapStateRows(simulationId),
    await listActiveMapBattleRows(simulationId),
    await listSimulationCities(simulationId),
    await listActiveDemilitarizedZones(simulationId)
  ];

  return {
    map: publicMap(map),
    states: mapStatesForMap(stateRows),
    battles: map ? battleRows.map(mapBattleRow) : [],
    cities: map ? cities.map(publicMapCity) : [],
    demilitarizedZones: map ? demilitarizedZones : []
  };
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

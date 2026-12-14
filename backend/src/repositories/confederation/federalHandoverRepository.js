import { resolveFederalHandover } from '../../../../shared/confederation/index.js';
import { createHexGrid, neighborIndex } from '../../../../shared/map/index.js';
import { all } from '../../config/database.js';
import { nearestCityOfCell } from '../../models/armyLocationModel.js';
import { syncAirBaseOwners } from '../airBases/airBaseRepository.js';
import { loadStateNationalityMap } from '../nationality/nationalityCatalogRepository.js';
import { listActiveWarSides } from '../premier/premierWarRepository.js';
import { moveTerritoryKm2 } from '../simulationAlliedTerritoryRepository.js';
import { loadCityCompositions } from '../simulationCityNationalityRepository.js';
import { syncSimulationCities } from '../simulationCitySeedRepository.js';
import { findSimulationMap, saveMapOwnership } from '../simulationMapRepository.js';

// Konfederacija svaki potez predaje clanicama teritoriju koju direktno drzi (REQ-SW-772).
async function loadMembersByConfederation(simulationId) {
  const rows = await all(
    `SELECT m.confederation_state_id, m.member_state_id FROM simulation_confederation_members m
     INNER JOIN simulation_states k ON k.id = m.confederation_state_id AND k.absorbed_into_state_id IS NULL
     WHERE m.simulation_id = ? ORDER BY m.member_state_id;`,
    [simulationId]
  );
  const members = new Map();
  rows.forEach((row) => {
    const key = Number(row.confederation_state_id);
    members.set(key, [...(members.get(key) ?? []), Number(row.member_state_id)]);
  });
  return members;
}

// Protivnici u ratovima u kojima je konfederacija ucesnik; protivnicka konfederacija ukljucuje svoje clanice.
function resolveOpponents(wars, confederationId, membersOf) {
  const opponents = new Set();
  wars.forEach(({ sides }) => {
    const opposite = sides.A.includes(confederationId) ? sides.B : sides.B.includes(confederationId) ? sides.A : [];
    opposite.forEach((stateId) => [stateId, ...(membersOf.get(stateId) ?? [])].forEach((id) => opponents.add(id)));
  });
  return opponents;
}

// Oblasti: celije istog zvanicnog vlasnika sa istim najblizim gradom.
function collectRegions(map, grid, holderByCell, cities, confederationId) {
  const regions = new Map();
  map.landCells.forEach((value, local) => {
    const official = Number(map.officials[local]);
    if (Number(map.holders[local]) !== confederationId || official === confederationId) return;
    const cell = Number(value);
    const cityId = Number(nearestCityOfCell(grid, cities, cell)?.id ?? 0);
    const key = `${official}:${cityId}`;
    if (!regions.has(key)) regions.set(key, { officialStateId: official, cityId, locals: [], borders: new Map() });
    const region = regions.get(key);
    region.locals.push(local);
    for (let direction = 0; direction < 6; direction += 1) {
      const holder = holderByCell.get(neighborIndex(grid, cell, direction));
      if (holder !== undefined) region.borders.set(holder, (region.borders.get(holder) ?? 0) + 1);
    }
  });
  return [...regions.values()];
}

async function applyFederalHandover(simulationId) {
  const membersOf = await loadMembersByConfederation(simulationId);
  if (!membersOf.size) return [];
  const map = await findSimulationMap(simulationId);
  const held = new Set((map?.holders ?? []).map(Number));
  const confederationIds = [...membersOf.keys()].filter((id) => held.has(id));
  if (!confederationIds.length) return [];

  const [wars, compositions, nationalityByState, cities] = await Promise.all([
    listActiveWarSides(simulationId), loadCityCompositions(simulationId), loadStateNationalityMap(simulationId),
    all('SELECT id, map_cell FROM simulation_cities WHERE simulation_id = ? AND map_cell IS NOT NULL;', [simulationId])
  ]);
  const grid = createHexGrid(map.cols, map.rows);
  const holderByCell = new Map(map.landCells.map((cell, local) => [Number(cell), Number(map.holders[local])]));
  const handovers = [];
  for (const confederationId of confederationIds) {
    const opponents = resolveOpponents(wars, confederationId, membersOf);
    const members = membersOf.get(confederationId).filter((id) => !opponents.has(id))
      .map((stateId) => ({ stateId, nationalityId: Number(nationalityByState.get(stateId) ?? 0) || null }));
    for (const region of collectRegions(map, grid, holderByCell, cities, confederationId)) {
      const target = resolveFederalHandover({
        ...region, ownerAtWar: opponents.has(region.officialStateId), composition: compositions.get(region.cityId) ?? new Map()
      }, members);
      if (!target) continue;
      region.locals.forEach((local) => {
        map.holders[local] = target.stateId;
        holderByCell.set(Number(map.landCells[local]), target.stateId);
      });
      handovers.push({ confederationId, ...target, cellCount: region.locals.length });
    }
  }
  if (!handovers.length) return [];

  // Zvanicna granica se ne mijenja: okupirana celija ostaje okupirana i pod clanicom (REQ-SW-544).
  await saveMapOwnership(map);
  for (const entry of handovers) await moveTerritoryKm2(entry.confederationId, entry.stateId, entry.cellCount * map.cellKm2);
  await syncSimulationCities(simulationId);
  await syncAirBaseOwners(simulationId, holderByCell);
  return handovers;
}

export { applyFederalHandover };

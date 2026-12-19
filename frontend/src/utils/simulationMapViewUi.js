import { MAP_CELL_KM2 } from '../../../shared/map/constants.js';
import { applyBattleProgress, createDomainContext, createHexGrid } from './mapEngine.js';
import { buildNationalityAndCityOwners } from './mapNationalityOwners.js';
import { buildOwnerGeometry, buildSilhouettePath, resolveCellsViewBox } from './mapRenderGeometry.js';
import { nationalityColor } from './nationalityUi.js';

function resolveDisplayOwner(stateById, mode, stateId) {
  if (mode !== 'confederations') return String(stateId);
  const state = stateById.get(stateId);
  return String(state?.confederationId ?? stateId);
}

// holdersOverride/officialsOverride crtaju zadato stanje (npr. mapa posle mirovnog sporazuma).
function buildSimulationMapModel({
  map, states, battles, mode, holdersOverride = null, officialsOverride = null, cities = null
}) {
  const grid = createHexGrid(map.cols, map.rows);
  const domain = createDomainContext(grid, map.landCells);
  const stateById = new Map(states.map((state) => [state.id, state]));
  const holders = holdersOverride ?? applyBattleProgress(map, battles);

  let owners;
  let officials;
  let hatchKeys;
  let cityOwners = null;
  if (mode === 'nationalities') {
    const assignment = buildNationalityAndCityOwners(map, cities ?? [], states, holders);
    owners = assignment.nationalityOwners;
    cityOwners = assignment.cityOwners;
    officials = owners;
    hatchKeys = owners.map(() => null);
  } else {
    owners = holders.map((holder) => resolveDisplayOwner(stateById, mode, holder));
    officials = (officialsOverride ?? map.officials).map((official) => resolveDisplayOwner(stateById, mode, official));
    hatchKeys = owners.map((owner, local) => (owner === officials[local] ? null : `${owner}>${officials[local]}`));
    cityOwners = buildNationalityAndCityOwners(map, cities ?? [], states, holders).cityOwners;
  }

  const political = buildOwnerGeometry(grid, map.landCells, owners);
  const hatch = buildOwnerGeometry(grid, map.landCells, hatchKeys, { smoothing: 1 });
  const hatchPairs = Object.keys(hatch.paths).map((key, index) => {
    const [holder, official] = key.split('>');
    return { id: `map-hatch-${index}`, key, holder, official };
  });
  const cityGeometry = buildOwnerGeometry(grid, map.landCells, cityOwners ?? owners.map(() => null), { smoothing: 1 });

  return {
    viewBox: resolveCellsViewBox(domain),
    silhouette: buildSilhouettePath(grid, map.landCells),
    paths: political.paths,
    labels: political.labels,
    hatchPairs,
    hatchPaths: hatchPairs.map((pair) => ({ id: pair.id, d: hatch.paths[pair.key], patternId: pair.id })),
    cityBorderPaths: Object.values(cityGeometry.paths),
    owners,
    // Stvarna kontrola celija (drzava), nezavisno od moda prikaza (REQ-SW-924).
    holderKeys: holders.map((holder) => String(holder)),
    cityOwners,
    cellCountByOwner: owners.reduce((counts, owner) => counts.set(owner, (counts.get(owner) ?? 0) + 1), new Map())
  };
}

// U modu Nacionalnosti km2 = broj celija x povrsina celije, ista mjera kao territoryKm2 drzava (REQ-SW-1020).
// Bez validnog cellKm2 koristi se MAP_CELL_KM2, inace bi filter km2 > 0 ispraznio legendu.
function buildLegendEntries(states, mode, nationalities = [], cellCountByOwner = null, cellKm2 = MAP_CELL_KM2) {
  if (mode === 'nationalities') {
    const areaPerCell = Number(cellKm2) > 0 ? Number(cellKm2) : MAP_CELL_KM2;
    return (nationalities ?? [])
      .map((entry, index) => {
        const key = `n${entry.id}`;
        const km2 = (cellCountByOwner?.get(key) ?? 0) * areaPerCell;
        return {
          key,
          name: entry.name,
          color: nationalityColor(entry, index),
          km2,
          group: null
        };
      })
      .filter((entry) => entry.km2 > 0);
  }
  if (mode !== 'confederations') {
    return states.filter((state) => !state.isConfederation && state.territoryKm2 > 0)
      .map((state) => ({ key: String(state.id), name: state.name, color: state.color, km2: state.territoryKm2, group: state.confederationName }));
  }
  const members = states.filter((state) => state.confederationId !== null);
  return states.filter((state) => state.confederationId === null).map((state) => {
    const km2 = state.isConfederation
      ? members.filter((member) => member.confederationId === state.id).reduce((sum, member) => sum + member.territoryKm2, 0)
      : state.territoryKm2;
    return { key: String(state.id), name: state.name, color: state.color, km2, group: null };
  }).filter((entry) => entry.km2 > 0);
}

export { applyBattleProgress, buildLegendEntries, buildSimulationMapModel };

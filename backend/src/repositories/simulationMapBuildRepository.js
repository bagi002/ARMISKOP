import { MAP_CELL_KM2, MAP_GENERATOR_VERSION, buildMapLayout } from '../../../shared/map/index.js';
import { insertSimulationMap } from './simulationMapRepository.js';

// entries: [{ key, stateId, km2, groupKey }]; raspored se racuna istim
// deterministickim algoritmom kao pregled u koraku rasporeda.
// decor: normalizovana podesavanja detalja iz koraka "Detalji mape" ili null (REQ-SW-343).
async function createSimulationMapFromLayout({ simulationId, seed, anchors, entries, decor = null }) {
  const territorial = entries.filter((entry) => entry.km2 > 0);
  if (territorial.length === 0) return null;

  const layout = buildMapLayout({
    seed,
    states: territorial.map((entry) => ({ key: entry.key, km2: entry.km2, groupKey: entry.groupKey ?? null })),
    anchors
  });
  const stateIdByKey = new Map(territorial.map((entry) => [entry.key, entry.stateId]));
  const holders = layout.keys.map((key) => stateIdByKey.get(key));
  const storedAnchors = Object.fromEntries(
    [...layout.anchors].map(([key, point]) => [String(stateIdByKey.get(key)), { x: point.x, y: point.y }])
  );

  const map = {
    simulationId,
    seed,
    generatorVersion: MAP_GENERATOR_VERSION,
    cellKm2: MAP_CELL_KM2,
    cols: layout.continent.cols,
    rows: layout.continent.rows,
    landCells: layout.continent.landCells,
    holders,
    officials: [...holders],
    anchors: storedAnchors,
    decor
  };
  await insertSimulationMap(map);
  return map;
}

export { createSimulationMapFromLayout };

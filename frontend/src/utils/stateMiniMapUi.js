import { cellCenterX, cellCenterY, createHexGrid } from './mapEngine.js';
import { buildSimulationMapModel } from './simulationMapViewUi.js';

// Mini mapa "Moja teritorija" na Pregledu (REQ-SW-622): politicka mapa isjecena oko celija koje drze moje
// drzave (konfederacija = njene clanice), okupirano (srafura glavne mape) i gradovi mojih drzava.
const PADDING_RATIO = 0.18;
const MIN_PADDING = 6;

function stateKeysOf(state) {
  return new Set([String(state.id), ...(state.members ?? []).map((member) => String(member.id))]);
}

function boundsOf(points) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const width = Math.max(1, Math.max(...xs) - minX);
  const height = Math.max(1, Math.max(...ys) - minY);
  const padding = Math.max(MIN_PADDING, Math.max(width, height) * PADDING_RATIO);
  return { x: minX - padding, y: minY - padding, width: width + padding * 2, height: height + padding * 2 };
}

// mapRecord je odgovor GET /map; null kada partija nema mapu ili drzava nema nijednu celiju.
function buildStateMiniMap(mapRecord, state) {
  const map = mapRecord?.map;
  if (!map || !state) return null;
  const keys = stateKeysOf(state);
  const model = buildSimulationMapModel({ map, states: mapRecord.states, battles: mapRecord.battles ?? [], mode: 'states' });
  const grid = createHexGrid(map.cols, map.rows);
  const mine = map.landCells.filter((cell, local) => keys.has(String(model.owners[local])));
  if (!mine.length) return null;
  const colorOf = new Map((mapRecord.states ?? []).map((item) => [String(item.id), item.color ?? null]));
  const hatchById = new Map(model.hatchPaths.map((hatch) => [hatch.id, hatch.d]));
  return {
    viewBox: boundsOf(mine.map((cell) => [cellCenterX(grid, cell), cellCenterY(grid, cell)])),
    silhouette: model.silhouette,
    regions: Object.entries(model.paths).map(([key, d]) => ({ key, d, color: colorOf.get(key) ?? null, isMine: keys.has(key) })),
    // Okupacija koja se tice mene: ja drzim tudje ili drugi drze moje.
    occupied: model.hatchPairs.filter((pair) => keys.has(pair.holder) || keys.has(pair.official))
      .map((pair) => ({ key: pair.key, d: hatchById.get(pair.id), isLoss: keys.has(pair.official) })),
    cities: (mapRecord.cities ?? []).filter((city) => keys.has(String(city.stateId))).map((city) => ({
      id: city.id, name: city.name, isCapital: Boolean(city.isCapital), x: cellCenterX(grid, city.cell), y: cellCenterY(grid, city.cell)
    })),
    cellCount: mine.length,
    cellKm2: Number(map.cellKm2) || 0
  };
}

export { buildStateMiniMap };

import { createHexGrid, holdsLoneZone, isZoneFormation, resolveResponsibilityZone } from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';

// Zona odgovornosti izabrane formacije na mapi (REQ-SW-1246). Zonu ima samo formacija iznad bataljona
// (brigada, divizija, armija/korpus), a u avijaciji i PVO i jedinica koja nije ni u jednoj formaciji (REQ-SW-1497).
const ZONE_KEY = 'zona';

function canShowResponsibilityZone(node) {
  return isZoneFormation(node) || ((node?.parentId ?? null) === null && holdsLoneZone(node));
}

// Jedna izabrana formacija -> { unitId, name, color, cells, path } (path je SVG d u koordinatama mape); inace null.
function buildResponsibilityZone({ map, holderKeys, nodes, selectedNodes, states = [] }) {
  if (!map || !holderKeys || selectedNodes?.length !== 1) return null;
  const node = selectedNodes[0];
  if (!canShowResponsibilityZone(node)) return null;
  const grid = createHexGrid(map.cols, map.rows);
  const cells = resolveResponsibilityZone({ grid, landCells: map.landCells, holderKeys, nodes, unitId: node.id, states });
  if (!cells.length) return null;
  const inZone = new Set(cells);
  const owners = map.landCells.map((cell) => (inZone.has(Number(cell)) ? ZONE_KEY : null));
  const path = buildOwnerGeometry(grid, map.landCells, owners, { smoothing: 1 }).paths[ZONE_KEY] ?? '';
  return { unitId: node.id, name: node.name, color: node.symbolSpec?.color ?? null, cells, path };
}

function describeResponsibilityZone(zone) {
  return zone ? `Zona odgovornosti: ${zone.name}` : '';
}

export { buildResponsibilityZone, canShowResponsibilityZone, describeResponsibilityZone };

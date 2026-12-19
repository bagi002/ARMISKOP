import { createHexGrid } from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';

// Magla rata na mapi (REQ-SW-616): backend salje fog.visibleCells u SP/MP; ostale celije kopna su pod maglom.

function isFogActive(fog) {
  return Boolean(fog && Array.isArray(fog.visibleCells));
}

// Celije kopna pod maglom (redoslijed map.landCells).
function listFoggedCells(map, fog) {
  if (!map || !isFogActive(fog)) return [];
  const visible = new Set(fog.visibleCells.map(Number));
  return map.landCells.map(Number).filter((cell) => !visible.has(cell));
}

// SVG d za celije pod maglom ili null kada magle nema (GM, GM multiplayer) ili je sve vidljivo.
function buildFogPath(map, fog) {
  if (!map || !isFogActive(fog)) return null;
  const visible = new Set(fog.visibleCells.map(Number));
  const owners = map.landCells.map((cell) => (visible.has(Number(cell)) ? null : 'fog'));
  if (!owners.includes('fog')) return null;
  return buildOwnerGeometry(createHexGrid(map.cols, map.rows), map.landCells, owners, { smoothing: 1 }).paths.fog ?? null;
}

// Udio vidljivog kopna za oznaku u traci alata.
function describeFog(map, fog) {
  if (!map || !isFogActive(fog)) return null;
  const total = map.landCells.length || 1;
  const percent = Math.round(((total - listFoggedCells(map, fog).length) / total) * 100);
  return `Magla rata · vidiš ${percent}% kopna`;
}

export { buildFogPath, describeFog, isFogActive, listFoggedCells };

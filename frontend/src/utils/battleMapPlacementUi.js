import { DEFAULT_FRONT_WIDTH, computeBattleAreas, createDomainContext, createHexGrid } from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';

function cellsForKm2(km2, cellKm2) {
  return Math.max(1, Math.round(Number(km2) / cellKm2));
}

// Isti ulaz kao na serveru: stvarni drzaoci celija, a celije aktivnih bitaka i aktivnih
// demilitarizovanih zona mirovnih sporazuma su rezervisane.
function buildBattleMapContext(record) {
  if (!record?.map) return null;
  const { map } = record;
  const grid = createHexGrid(map.cols, map.rows);
  const domain = createDomainContext(grid, map.landCells);
  const reserved = new Set();
  const demilitarized = new Set();
  const addCells = (cells, target) => cells.forEach((cell) => {
    const local = domain.localByCell.get(Number(cell));
    if (local !== undefined) target.add(local);
  });
  record.battles.forEach((battle) => addCells([...battle.targetCells, ...battle.backlineCells], reserved));
  (record.demilitarizedZones ?? []).forEach((zone) => addCells(zone.cells, demilitarized));
  demilitarized.forEach((local) => reserved.add(local));
  return { map, grid, domain, reserved, demilitarized };
}

function hasCommonBorder(context, attackerStateId, defenderStateId) {
  const { domain, map } = context;
  for (let local = 0; local < domain.count; local += 1) {
    if (map.holders[local] !== defenderStateId) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor >= 0 && map.holders[neighbor] === attackerStateId) return true;
    }
  }
  return false;
}

function computeBattlePlacementPreview(context, { attackerStateId, defenderStateId, placement, frontWidth, targetTerritory, backlineTerritory }) {
  if (!context || !attackerStateId || !defenderStateId) return null;
  if (!hasCommonBorder(context, attackerStateId, defenderStateId)) return { error: 'no_border' };
  if (!placement) return { error: 'missing_anchor' };
  const areas = computeBattleAreas({
    domain: context.domain,
    holders: context.map.holders,
    attackerStateId,
    defenderStateId,
    anchor: placement,
    widthFactor: frontWidth ?? DEFAULT_FRONT_WIDTH,
    targetCellCount: cellsForKm2(targetTerritory || 1, context.map.cellKm2),
    backlineCellCount: cellsForKm2(backlineTerritory || 1, context.map.cellKm2),
    reserved: context.reserved
  });
  if (areas.error) return areas;
  const { domain } = context;
  return {
    ...areas,
    anchorPoint: { x: domain.x[areas.defenderLocal], y: domain.y[areas.defenderLocal] }
  };
}

function buildPlacementOverlay(context, preview) {
  const owners = new Array(context.domain.count).fill(null);
  context.reserved.forEach((local) => {
    owners[local] = context.demilitarized?.has(local) ? 'demilitarized' : 'reserved';
  });
  if (preview && !preview.error) {
    preview.target.forEach((local) => {
      owners[local] = 'target';
    });
    preview.backline.forEach((local) => {
      owners[local] = 'backline';
    });
  }
  return buildOwnerGeometry(context.grid, context.map.landCells, owners, { smoothing: 1 }).paths;
}

const placementErrorMessages = {
  no_border: 'Teritorijalni nosioci napada i odbrane se ne granice na mapi. Bitka je moguća samo između susjednih država.',
  border_reserved: 'Cijela zajednička granica je zauzeta drugim aktivnim bitkama ili demilitarizovanom zonom mirovnog sporazuma.',
  missing_anchor: 'Klikni na mapi dio zajedničke granice na kojem se vodi bitka.'
};

function validateMapPlacement(preview) {
  if (!preview) return '';
  return preview.error ? placementErrorMessages[preview.error] ?? 'Položaj bitke na mapi nije ispravan.' : '';
}

function describeShortfall(preview, cellKm2) {
  if (!preview || preview.error) return '';
  const parts = [];
  if (preview.targetShortfall > 0) parts.push(`cilj ${preview.targetShortfall * cellKm2} km2`);
  if (preview.backlineShortfall > 0) parts.push(`zaleđe ${preview.backlineShortfall * cellKm2} km2`);
  return parts.length > 0
    ? `Na mapi nema dovoljno slobodnih ćelija uz ovaj dio granice (${parts.join(', ')} ostaje van prikaza). Bitka i dalje važi po km2.`
    : '';
}

export { buildBattleMapContext, buildPlacementOverlay, computeBattlePlacementPreview, describeShortfall, validateMapPlacement };

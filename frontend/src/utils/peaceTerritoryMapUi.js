import { applyBattleProgress, findNearestLocal, zoneKey } from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';
import { collectBrushLocals } from './peaceTerritorySelectionUi.js';

// Cetka u rezimu "Uredi na mapi": 'return' oznacava celije zona kao vracene, 'keep' kao
// zadrzane, 'clear' kao nerasporedjene. Zona dobija rucni spisak (returnCells + keepCells).
// locals = sve celije poteza cetke; bez njih se koristi point + radius (jedan klik).
function paintZoneCells({ context, decisions, zones, point = null, locals = null, radius = 0, mode }) {
  let brush;
  if (locals) {
    brush = new Set(locals);
  } else {
    const center = findNearestLocal(context.domain, point.x, point.y);
    if (center < 0) return decisions;
    brush = new Set(collectBrushLocals(context.domain, center, radius));
  }
  let next = decisions;
  zones.forEach((zone) => {
    const touched = zone.settledLocals.filter((local) => brush.has(local));
    if (touched.length === 0) return;
    const returned = new Set(zone.returnLocals);
    const kept = new Set(zone.annexLocals);
    touched.forEach((local) => {
      returned.delete(local);
      kept.delete(local);
      if (mode === 'return') returned.add(local);
      if (mode === 'keep') kept.add(local);
    });
    const toCells = (set) => [...set].map((local) => Number(context.domain.cells[local]));
    next = [
      ...next.filter((entry) => zoneKey(entry.holderStateId, entry.officialStateId) !== zone.key),
      { holderStateId: zone.holderStateId, officialStateId: zone.officialStateId, returnCells: toCells(returned), keepCells: toCells(kept) }
    ];
  });
  return next;
}

// Drzaoci kako ih danas prikazuje mapa (napredak svih aktivnih frontova).
function resolveDisplayedHolders(record) {
  return record?.map ? applyBattleProgress(record.map, record.battles) : [];
}

function buildChangedOverlay(context, currentHolders, finalHolders) {
  if (!context) return {};
  const owners = finalHolders.map((holder, local) => (holder !== currentHolders[local] ? 'changed' : null));
  return buildOwnerGeometry(context.grid, context.map.landCells, owners, { smoothing: 1 }).paths;
}

function listCityOwnerChanges(context, cities, currentHolders, finalHolders) {
  if (!context) return [];
  return (cities ?? []).map((city) => {
    const local = context.domain.localByCell.get(Number(city.cell));
    if (local === undefined || currentHolders[local] === finalHolders[local]) return null;
    return { id: city.id, name: city.name, population: city.population, fromStateId: currentHolders[local], toStateId: finalHolders[local] };
  }).filter(Boolean);
}

function countUnassignedCells(zones) {
  return zones.reduce((sum, zone) => sum + (zone.unassignedLocals?.length ?? 0), 0);
}

export { buildChangedOverlay, countUnassignedCells, listCityOwnerChanges, paintZoneCells, resolveDisplayedHolders };

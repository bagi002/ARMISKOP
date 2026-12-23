import { toCellArea } from '../../../shared/military/formationArea.js';
import { areaTest } from './armyAreaUi.js';
import { cellsByOwner, listAncestorIds, listUnitIds } from './armyBorderPlanUi.js';

// Pomjeranje granice na Karti (REQ-SW-1434): polazna podjela, najmanji prostor i šta ide serveru.
// Formaciji ostaje bar jedna ćelija po jedinici, ali ne više nego što ih već drži.
function resolveMinCells(territory, ownerByCell) {
  const cells = cellsByOwner(ownerByCell);
  return new Map(territory.areas.map(({ id }) => [id, Math.max(1, Math.min(cells.get(id)?.length ?? 0, listUnitIds(territory, id).length))]));
}

// Granice se pomjeraju od zadatih prostora, a gdje ih nema od stvarnih. Podjela i tada pokriva teritoriju bez preklapanja.
function buildBorderBase({ territory, rowById, positions }) {
  const owners = new Map(territory.ownerByCell);
  const claimed = new Set();
  territory.areas.forEach(({ id }) => {
    const area = rowById.get(id)?.group.mapArea;
    if (!area) return;
    const isInside = areaTest(area, positions);
    territory.ownerByCell.forEach((_owner, cell) => {
      if (claimed.has(cell) || !isInside(cell)) return;
      claimed.add(cell);
      owners.set(cell, id);
    });
  });
  const left = cellsByOwner(owners);
  // Formacija koju su tuđi prostori potpuno prekrili zadržava ono što stvarno drži.
  territory.areas.filter(({ id }) => !left.get(id)?.length).forEach(({ id, cells }) => cells.forEach((cell) => owners.set(cell, id)));
  return owners;
}

// Koliki dio novih prostora će formacije stvarno držati kada jedinice stignu; predicted: ćelija -> formacija po računu karte.
function resolveHeldShare({ current, predicted, changedIds }) {
  const wanted = [...current].filter(([, owner]) => changedIds.includes(owner));
  return wanted.length ? wanted.filter(([cell, owner]) => predicted.get(cell) === owner).length / wanted.length : 1;
}

// Prostori za server: formacije čija se granica pomjerila, susjedi čiji bi raniji prostor inače ostao preko novog i više
// formacije koje već imaju zadat prostor, a ispod njih se granica promijenila.
function listAreaChanges({ territory, base, current, plan, rows, positions, ownCells }) {
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const cells = cellsByOwner(current);
  const moved = new Set(plan.changedIds);
  const savedTest = (id) => { const area = rowById.get(id)?.group.mapArea; return area ? areaTest(area, positions) : null; };
  const overlapped = territory.areas.map(({ id }) => id).filter((id) => {
    const isInside = !moved.has(id) && cells.get(id)?.length ? savedTest(id) : null;
    return isInside && plan.changedIds.some((other) => cells.get(other).some(isInside));
  });
  const changed = [...current].filter(([cell, owner]) => base.get(cell) !== owner);
  const above = [...new Set(plan.changedIds.flatMap((id) => listAncestorIds(rowById, id)))].filter((id) => savedTest(id));
  const ancestors = above.map((id) => {
    const kept = new Set(ownCells.filter(savedTest(id)));
    changed.forEach(([cell, owner]) => { if (listAncestorIds(rowById, owner).includes(id)) kept.add(cell); else kept.delete(cell); });
    return { groupId: id, cells: [...kept] };
  }).filter((entry) => entry.cells.length);
  return [...ancestors, ...[...plan.changedIds, ...overlapped].map((id) => ({ groupId: id, cells: cells.get(id) }))]
    .map(({ groupId, cells: held }) => ({ groupId, area: toCellArea(held) }));
}

export { buildBorderBase, listAreaChanges, resolveHeldShare, resolveMinCells };

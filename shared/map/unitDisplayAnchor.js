import { cellAtPoint, cellCenterX, cellCenterY, neighborIndex } from './hexGrid.js';

// Polozaj simbola formacije (REQ-SW-924, REQ-SW-925). Teziste podredjenih jedinica moze pasti na tudju
// teritoriju (ili more), pa se simbol crta na teritoriji koju drzava KONTROLISE (okupator, ne formalni vlasnik).
// Pravilo: (1) teziste na svojoj teritoriji ostaje; (2) ako je bar jedna podredjena jedinica stvarno na svojoj
// teritoriji, simbol ide na najblizu kontrolisanu celiju (pretraga prstenovima, najvise MAX_RING); (3) inace
// (sve jedinice na tudjoj teritoriji - napredovanje, saveznicki prolaz, egzil) ili ako nema celije u dometu,
// polozaj stvarne jedinice najblize tezistu. Pojedinacne jedinice i podaci se ne mijenjaju.
const MAX_RING = 12;

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearestMember(center, members) {
  return members.reduce((best, node) => (distance(node, center) < distance(best, center) ? node : best), members[0]);
}

function nearestControlledCell(grid, ownerByCell, stateKey, startCell) {
  const seen = new Set([startCell]);
  let ring = [startCell];
  for (let depth = 0; depth < MAX_RING && ring.length; depth += 1) {
    const next = [];
    for (const cell of ring) {
      for (let direction = 0; direction < 6; direction += 1) {
        const neighbor = neighborIndex(grid, cell, direction);
        if (neighbor < 0 || seen.has(neighbor)) continue;
        seen.add(neighbor);
        if (ownerByCell.get(neighbor) === stateKey) return neighbor;
        next.push(neighbor);
      }
    }
    ring = next;
  }
  return -1;
}

// territory: { grid, ownerByCell: Map<cell, stateKey> } (kontrola celija); bez nje vraca teziste.
function resolveFormationAnchor(center, members, stateId, territory) {
  if (!territory || stateId === null || stateId === undefined) return center;
  const { grid, ownerByCell } = territory;
  const stateKey = String(stateId);
  const centerCell = cellAtPoint(grid, center.x, center.y);
  if (centerCell >= 0 && ownerByCell.get(centerCell) === stateKey) return center;
  const ownTerritory = members.some((node) => ownerByCell.get(cellAtPoint(grid, node.x, node.y)) === stateKey);
  if (ownTerritory && centerCell >= 0) {
    const cell = nearestControlledCell(grid, ownerByCell, stateKey, centerCell);
    if (cell >= 0) return { x: cellCenterX(grid, cell), y: cellCenterY(grid, cell) };
  }
  const closest = nearestMember(center, members);
  return { x: closest.x, y: closest.y };
}

export { MAX_RING, resolveFormationAnchor };

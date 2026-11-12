import { neighborIndex } from '../map/hexGrid.js';
import { resolveEnemyStates } from './territoryAccess.js';

// Zona kontrole (REQ-SW-350): posle svakog koraka celije neprijateljske drzave na celiji jedinice i u
// prstenu od 1 celije prelaze drzavi jedinice kao okupirane, ako u njima nema neprijateljske jedinice
// i nisu celije grada. Gradovi padaju samo po pravilu grada (paket bitaka).
// units: [{ stateId, cell }]; captureStateOf(drzavaVojske) -> teritorijalna drzava ili null (UN).
function resolveZoneOfControl({ grid, holderByCell, units, cityCells, relations, captureStateOf }) {
  const statesByCell = new Map();
  for (const unit of units) {
    if (!statesByCell.has(unit.cell)) statesByCell.set(unit.cell, new Set());
    statesByCell.get(unit.cell).add(Number(unit.stateId));
  }
  const changes = new Map();
  for (const unit of units) {
    const captor = captureStateOf(unit.stateId);
    const enemies = resolveEnemyStates(relations, unit.stateId);
    if (captor === null || captor === undefined || enemies.size === 0) continue;
    const cells = [unit.cell];
    for (let direction = 0; direction < 6; direction += 1) cells.push(neighborIndex(grid, unit.cell, direction));
    for (const cell of cells) {
      if (cell < 0 || changes.has(cell) || cityCells.has(cell)) continue;
      const holder = holderByCell.get(cell);
      if (holder === undefined || holder === null || !enemies.has(Number(holder))) continue;
      const present = statesByCell.get(cell);
      if (present && [...present].some((stateId) => enemies.has(stateId))) continue;
      changes.set(cell, { cell, from: Number(holder), to: Number(captor) });
    }
  }
  return [...changes.values()];
}

export { resolveZoneOfControl };

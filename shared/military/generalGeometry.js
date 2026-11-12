import { neighborIndex } from '../map/hexGrid.js';
import { cellDistanceKm } from '../movement/battleRules.js';

// Geometrija planera generala (REQ-SW-392): front, sektori i snaga u radijusu.
const SECTOR_RADIUS_KM = 50;
const THREAT_RADIUS_KM = 100;
const CITY_THREAT_KM = 30;

function distanceKm(world, fromCell, toCell) {
  return cellDistanceKm(world.grid, fromCell, toCell);
}

function holderOf(world, cell) {
  const holder = world.holderByCell.get(Number(cell));
  return holder === undefined || holder === null ? null : Number(holder);
}

// Celije sa holderom iz ownSet koje granice sa celijom drzave iz threatSet.
function resolveFrontCells(world, ownSet, threatSet) {
  if (!threatSet.size) return [];
  const front = [];
  for (const [cell, holder] of world.holderByCell) {
    if (!ownSet.has(Number(holder))) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(world.grid, Number(cell), direction);
      if (next >= 0 && threatSet.has(holderOf(world, next))) {
        front.push(Number(cell));
        break;
      }
    }
  }
  return front;
}

// Pohlepno grupisanje: prva slobodna celija je sjeme, sve u SECTOR_RADIUS_KM su njen sektor.
function clusterSectors(world, cells, radiusKm = SECTOR_RADIUS_KM) {
  const remaining = [...cells].sort((left, right) => left - right);
  const sectors = [];
  while (remaining.length) {
    const seed = remaining.shift();
    const members = [seed];
    for (let index = remaining.length - 1; index >= 0; index -= 1) {
      if (distanceKm(world, seed, remaining[index]) <= radiusKm) members.push(remaining.splice(index, 1)[0]);
    }
    sectors.push({ center: seed, cells: members });
  }
  return sectors;
}

function sumStrengthNear(world, units, cell, km) {
  return units.reduce((sum, unit) => (unit.cell !== null && distanceKm(world, unit.cell, cell) <= km ? sum + unit.strength : sum), 0);
}

function nearestBy(world, fromCell, items, cellOf = (item) => item.cell) {
  let best = null;
  let bestKm = Infinity;
  for (const item of items) {
    const cell = cellOf(item);
    if (cell === null || cell === undefined) continue;
    const km = distanceKm(world, fromCell, cell);
    if (km < bestKm) {
      best = item;
      bestKm = km;
    }
  }
  return best ? { item: best, km: bestKm } : null;
}

// Svoja celija udaljena bar minKm od centra, najbliza jedinici (cilj povlacenja).
function findRetreatCell(world, unitCell, centerCell, minKm) {
  let best = null;
  let bestKm = Infinity;
  for (const [cell, holder] of world.holderByCell) {
    if (!world.ownStates.has(Number(holder)) || distanceKm(world, Number(cell), centerCell) < minKm) continue;
    const km = distanceKm(world, unitCell, Number(cell));
    if (km < bestKm) {
      best = Number(cell);
      bestKm = km;
    }
  }
  return best;
}

export {
  CITY_THREAT_KM,
  SECTOR_RADIUS_KM,
  THREAT_RADIUS_KM,
  clusterSectors,
  distanceKm,
  findRetreatCell,
  holderOf,
  nearestBy,
  resolveFrontCells,
  sumStrengthNear
};

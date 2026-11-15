import { neighborIndex } from '../map/hexGrid.js';
import { clusterSectors, distanceKm, holderOf, nearestBy } from './generalGeometry.js';
import { blocStrength } from './generalNeighborThreat.js';

// Mirnodopski raspored (REQ-SW-469): bez neprijatelja general drzi slobodne kopnene jedinice uz granice
// sa stranim susjedima; snaga se dijeli po vojsci susjeda, a svaka granica dobija bar jednu jedinicu.
const NEIGHBOR_BASE_WEIGHT = 50;
const STICKY_KM = 40;

function listOf(map, stateId) {
  return (map?.[String(stateId)] ?? []).map(Number);
}

function friendlyStates(world) {
  return new Set([...world.ownStates, ...listOf(world.relations?.allies, world.stateId)]);
}

// Svoje celije uz granicu, po stranom susjedu (bez saveznika i drzava iz iste konfederacije).
function borderCellsByNeighbor(world, friendly) {
  const byNeighbor = new Map();
  for (const [cell, holder] of world.holderByCell) {
    if (!world.ownStates.has(Number(holder))) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(world.grid, Number(cell), direction);
      const other = next >= 0 ? holderOf(world, next) : null;
      if (other === null || friendly.has(other)) continue;
      if (!byNeighbor.has(other)) byNeighbor.set(other, new Set());
      byNeighbor.get(other).add(Number(cell));
    }
  }
  return byNeighbor;
}

// Ukupna snaga susjeda, nezavisno od toga gdje su mu jedinice ovog poteza (stabilan raspored, REQ-SW-497);
// clanica konfederacije nosi snagu cijele konfederacije (REQ-SW-521).
function neighborStrength(world, neighborId) {
  return blocStrength(world, neighborId);
}

// Glavni sektor granice: najduzi dio granice; ne zavisi od kretanja stranih jedinica, pa ne skace iz poteza u potez.
function mainBorderSector(world, cells) {
  return clusterSectors(world, [...cells])
    .sort((left, right) => right.cells.length - left.cells.length || left.center - right.center)[0];
}

function sectorLabel(world, center, neighborId) {
  const city = nearestBy(world, center, world.cities.filter((entry) => world.ownStates.has(holderOf(world, entry.cell))));
  const neighbor = world.stateNames?.[neighborId] ?? `drzava #${neighborId}`;
  return city ? `Granica sa ${neighbor} (kod ${city.item.name})` : `Granica sa ${neighbor}`;
}

function buildPeaceSectors(world) {
  const friendly = friendlyStates(world);
  return [...borderCellsByNeighbor(world, friendly)].map(([stateId, cells]) => {
    const sector = mainBorderSector(world, cells);
    return { neighborId: stateId, center: sector.center, label: sectorLabel(world, sector.center, stateId), weight: NEIGHBOR_BASE_WEIGHT + neighborStrength(world, stateId) };
  }).sort((left, right) => right.weight - left.weight || left.neighborId - right.neighborId);
}

function takeNearest(world, pool, cell) {
  const found = nearestBy(world, cell, pool);
  pool.splice(pool.indexOf(found.item), 1);
  return found.item;
}

// Granica kojoj blok vec pripada: cilj njegovog naredjenja generala (ili polozaj) blizu centra granice.
function currentSectorOf(world, block, sectors) {
  const unit = world.armyUnits.find((entry) => entry.id === block.unitIds[0]);
  const order = unit?.order;
  const cell = order?.issuedBy === 'general' && Number.isInteger(order.target?.cell) ? order.target.cell : block.cell;
  const found = nearestBy(world, cell, sectors, (sector) => sector.center);
  return found && distanceKm(world, cell, found.item.center) <= STICKY_KM ? found.item : null;
}

// Vraca [{ block, sector }]: blokovi zadrzavaju svoju granicu (REQ-SW-497), granica bez jedinice dobija
// najblizi slobodan blok, a ostatak ide po udjelu snage susjeda.
function planPeaceDeployment(world, pool) {
  const ground = pool.filter((block) => block.kind === 'ground');
  const sectors = buildPeaceSectors(world);
  if (!sectors.length || !ground.length) return { assignments: [], sectors };
  const total = ground.reduce((sum, block) => sum + block.strength, 0);
  const weights = sectors.reduce((sum, sector) => sum + sector.weight, 0);
  const assigned = new Map(sectors.map((sector) => [sector, 0]));
  const assignments = [];
  const give = (sector, block) => {
    assignments.push({ block, sector });
    assigned.set(sector, assigned.get(sector) + block.strength);
  };
  [...ground].forEach((block) => {
    const sector = currentSectorOf(world, block, sectors);
    if (!sector) return;
    ground.splice(ground.indexOf(block), 1);
    give(sector, block);
  });
  sectors.forEach((sector) => {
    if (assigned.get(sector) > 0) return;
    if (ground.length) {
      give(sector, takeNearest(world, ground, sector.center));
      return;
    }
    const counts = new Map();
    assignments.forEach((entry) => counts.set(entry.sector, (counts.get(entry.sector) ?? 0) + 1));
    const spare = assignments.filter((entry) => counts.get(entry.sector) > 1);
    const found = nearestBy(world, sector.center, spare, (entry) => entry.block.cell);
    if (!found) return;
    assigned.set(found.item.sector, assigned.get(found.item.sector) - found.item.block.strength);
    assignments.splice(assignments.indexOf(found.item), 1);
    give(sector, found.item.block);
  });
  [...ground].sort((left, right) => right.strength - left.strength || left.id - right.id).forEach((block) => {
    const sector = [...sectors].sort((left, right) => (total * right.weight / weights - assigned.get(right))
      - (total * left.weight / weights - assigned.get(left)))[0];
    give(sector, block);
  });
  return { assignments, sectors };
}

export { borderCellsByNeighbor, friendlyStates, planPeaceDeployment };

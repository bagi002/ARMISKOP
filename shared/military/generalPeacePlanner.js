import { neighborIndex } from '../map/hexGrid.js';
import { clusterSectors, distanceKm, holderOf, nearestBy } from './generalGeometry.js';

// Mirnodopski raspored (REQ-SW-469): bez neprijatelja general drzi slobodne kopnene jedinice uz granice
// sa stranim susjedima; snaga se dijeli po vojsci susjeda, a svaka granica dobija bar jednu jedinicu.
const NEIGHBOR_BASE_WEIGHT = 50;
const PEACE_THREAT_KM = 250;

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

// Strane (ne savezničke) jedinice u PEACE_THREAT_KM od granice, bez obzira kojoj drzavi pripadaju.
function foreignStrengthNear(world, friendly, cell) {
  return world.units.filter((unit) => !friendly.has(unit.stateId) && unit.cell !== null && distanceKm(world, unit.cell, cell) <= PEACE_THREAT_KM)
    .reduce((sum, unit) => sum + unit.strength, 0);
}

// Glavni sektor granice: najveca strana snaga u blizini, pa najduzi dio granice.
function mainBorderSector(world, friendly, cells) {
  return clusterSectors(world, [...cells])
    .map((sector) => ({ ...sector, threat: foreignStrengthNear(world, friendly, sector.center) }))
    .sort((left, right) => right.threat - left.threat || right.cells.length - left.cells.length || left.center - right.center)[0];
}

function sectorLabel(world, center, neighborId) {
  const city = nearestBy(world, center, world.cities.filter((entry) => world.ownStates.has(holderOf(world, entry.cell))));
  const neighbor = world.stateNames?.[neighborId] ?? `drzava #${neighborId}`;
  return city ? `Granica sa ${neighbor} (kod ${city.item.name})` : `Granica sa ${neighbor}`;
}

function buildPeaceSectors(world) {
  const friendly = friendlyStates(world);
  return [...borderCellsByNeighbor(world, friendly)].map(([stateId, cells]) => {
    const sector = mainBorderSector(world, friendly, cells);
    return { neighborId: stateId, center: sector.center, label: sectorLabel(world, sector.center, stateId), weight: NEIGHBOR_BASE_WEIGHT + sector.threat };
  }).sort((left, right) => right.weight - left.weight || left.neighborId - right.neighborId);
}

function takeNearest(world, pool, cell) {
  const found = nearestBy(world, cell, pool);
  pool.splice(pool.indexOf(found.item), 1);
  return found.item;
}

// Vraca [{ block, sector }]: prvo po jedna jedinica za svaku granicu, ostatak po udjelu snage susjeda.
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
  sectors.forEach((sector) => {
    if (ground.length) give(sector, takeNearest(world, ground, sector.center));
  });
  [...ground].sort((left, right) => right.strength - left.strength || left.id - right.id).forEach((block) => {
    const sector = [...sectors].sort((left, right) => (total * right.weight / weights - assigned.get(right))
      - (total * left.weight / weights - assigned.get(left)))[0];
    give(sector, block);
  });
  return { assignments, sectors };
}

export { planPeaceDeployment };

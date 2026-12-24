import { distanceKm, holderOf, nearestBy, sumStrengthNear, THREAT_RADIUS_KM } from './generalGeometry.js';

// Dodjela jedinica sektorima (REQ-SW-545, REQ-SW-548, REQ-SW-559, REQ-SW-560).
const ARRIVED_KM = 15;

function moveAction(block, cell, reason) {
  return { groupId: block.id, unitIds: block.unitIds, payload: { type: 'move', targetCell: cell }, reason };
}

function attackAction(block, target, reason) {
  const payload = target.cityId ? { type: 'attack', targetCityId: target.cityId } : { type: 'attack', targetCell: target.cell };
  return { groupId: block.id, unitIds: block.unitIds, payload, reason };
}

function pickNearest(world, pool, cell) {
  const found = nearestBy(world, cell, pool.filter((block) => block.kind === 'ground'));
  if (!found) return null;
  pool.splice(pool.indexOf(found.item), 1);
  return found.item;
}

function presentNear(world, cell, fixedUnits, committed) {
  return sumStrengthNear(world, fixedUnits, cell, ARRIVED_KM)
    + committed
      .filter((entry) => distanceKm(world, entry.cell, cell) <= ARRIVED_KM)
      .reduce((sum, entry) => sum + entry.strength, 0);
}

// Cilj kretanja: najslabije pokrivena celija fronta u sektoru (siri liniju, ne gomila sve u seed).
function pickFrontPost(world, sector, fixedUnits, committed) {
  const cells = sector.cells?.length ? sector.cells : [sector.center];
  let best = sector.center;
  let bestPresent = Infinity;
  cells.forEach((cell) => {
    const present = presentNear(world, cell, fixedUnits, committed);
    if (present < bestPresent || (present === bestPresent && cell < best)) {
      best = cell;
      bestPresent = present;
    }
  });
  return best;
}

function sectorOrders(world, sector, blocks, present, params, destinations) {
  const nearby = blocks.filter((block) => distanceKm(world, block.cell, sector.center) <= THREAT_RADIUS_KM);
  const enough = present + nearby.reduce((sum, block) => sum + block.strength, 0) >= sector.threat * params.attackSuperiority;
  return blocks.map((block, index) => {
    const dest = destinations[index] ?? sector.center;
    const near = distanceKm(world, block.cell, dest) <= THREAT_RADIUS_KM;
    if (sector.mode === 'attack' && sector.target && enough && near) {
      return attackAction(block, sector.target, `${sector.label}: nadmoć ${params.attackSuperiority}x postignuta, napad`);
    }
    if (distanceKm(world, block.cell, dest) <= ARRIVED_KM) return null;
    const why = sector.mode === 'attack'
      ? (enough ? 'okupljanje za napad' : 'okupljanje za napad (nema nadmoći)')
      : `prijetnja ${Math.round(sector.threat)}`;
    return moveAction(block, dest, `${sector.label}: ${why}`);
  }).filter(Boolean);
}

function isOwnCell(world, cell) {
  if (!world.holderByCell?.size || !world.ownStates) return true;
  return world.ownStates.has(holderOf(world, cell));
}

function poolGroundStrength(pool) {
  return pool.filter((block) => block.kind === 'ground').reduce((sum, block) => sum + block.strength, 0);
}

function assignSectors(world, sectors, pool, params, { helpCap, fixedUnits, shortages }) {
  const actions = [];
  let helpUsed = 0;
  const committed = [];
  const presentAt = (center) => sumStrengthNear(world, fixedUnits, center, THREAT_RADIUS_KM)
    + committed
      .filter((entry) => distanceKm(world, entry.cell, center) <= THREAT_RADIUS_KM)
      .reduce((sum, entry) => sum + entry.strength, 0);

  const ranked = [...sectors].map((sector) => {
    const present = presentAt(sector.center);
    const factor = sector.mode === 'attack' ? params.attackSuperiority : params.defenseFactor;
    let need = sector.threat * factor - present;
    if (sector.mode === 'attack' && sector.threat <= 0) need = Math.max(need, 1);
    return { sector, present, need };
  }).sort((left, right) => Number(left.sector.mode === 'attack') - Number(right.sector.mode === 'attack')
    || Number(!left.sector.first) - Number(!right.sector.first)
    || Number(!left.sector.liberate) - Number(!right.sector.liberate)
    || right.need - left.need
    || left.sector.center - right.sector.center);

  for (const entry of ranked) {
    let { sector } = entry;
    const present = presentAt(sector.center);
    let factor = sector.mode === 'attack' ? params.attackSuperiority : params.defenseFactor;
    let need = sector.threat * factor - present;
    if (sector.mode === 'attack' && sector.threat <= 0) need = Math.max(need, 1);

    if (sector.mode === 'attack' && present + poolGroundStrength(pool) < sector.threat * params.attackSuperiority) {
      // Odlozen napad na grad u tudjoj teritoriji ne vuce jedinice da "drze liniju" kod mete (REQ-SW-902).
      if (!isOwnCell(world, sector.center)) {
        shortages.push(`${sector.label}: napad odložen (nedovoljno snaga), jedinice ostaju na svom frontu`);
        continue;
      }
      shortages.push(`${sector.label}: napad odložen (nedovoljno snaga), drži liniju`);
      sector = { ...sector, mode: 'defend', target: null, label: `${sector.label} (drži)` };
      factor = params.defenseFactor;
      need = sector.threat * factor - present;
    }

    const assigned = [];
    const destinations = [];
    while (need > 0) {
      if (sector.mode === 'support' && helpUsed >= helpCap) break;
      const dest = pickFrontPost(world, sector, fixedUnits, committed);
      const block = pickNearest(world, pool, dest);
      if (!block) break;
      assigned.push(block);
      destinations.push(dest);
      committed.push({ cell: dest, strength: block.strength });
      need -= block.strength;
      if (sector.mode === 'support') helpUsed += block.strength;
    }
    if (need > 0) shortages.push(`${sector.label}: nedostaje snage ${Math.round(need)}`);
    actions.push(...sectorOrders(world, sector, assigned, present, params, destinations));
  }
  return actions;
}

export { ARRIVED_KM, assignSectors, moveAction, pickFrontPost };

import { distanceKm, holderOf, resolveFrontCells } from './generalGeometry.js';

// Domet napada (REQ-SW-900, Issue #396): bez zajednicke granice vojska napada samo grad mete blizu svoje
// teritorije, ne salje jedinice preko cijele federacije (npr. Slovenija -> Pljevlja, 340 km).
const ATTACK_REACH_KM = 120;

function hasMap(world) {
  return Boolean(world?.grid) && Boolean(world?.holderByCell?.size);
}

function ownCells(world) {
  const cells = [];
  for (const [cell, holder] of world.holderByCell) {
    if (world.ownStates.has(Number(holder))) cells.push(Number(cell));
  }
  return cells;
}

function shareFront(world, targetId) {
  return resolveFrontCells(world, world.ownStates, new Set([Number(targetId)])).length > 0;
}

// Grad mete najblizi nasoj teritoriji: { item, km } ili null (mjereno od najblize nase celije, ne od glavnog grada).
function nearestTargetCity(world, targetId, cells = ownCells(world)) {
  let best = null;
  let bestKm = Infinity;
  world.cities.filter((city) => holderOf(world, city.cell) === Number(targetId)).forEach((city) => {
    const km = cells.reduce((min, cell) => Math.min(min, distanceKm(world, cell, city.cell)), Infinity);
    if (km < bestKm || (km === bestKm && best && city.id < best.id)) {
      best = city;
      bestKm = km;
    }
  });
  return best ? { item: best, km: bestKm } : null;
}

// { front, city, reachable }: bez mape (testovi bez geometrije) napad je dozvoljen kao ranije.
function resolveAttackReach(world, targetId) {
  if (!hasMap(world)) return { front: false, city: null, reachable: true };
  if (shareFront(world, targetId)) return { front: true, city: null, reachable: true };
  const city = nearestTargetCity(world, targetId);
  return { front: false, city, reachable: Boolean(city) && city.km <= ATTACK_REACH_KM };
}

export { ATTACK_REACH_KM, nearestTargetCity, resolveAttackReach };

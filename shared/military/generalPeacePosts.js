import { neighborIndex } from '../map/hexGrid.js';
import { distanceKm, holderOf } from './generalGeometry.js';
import { blocKey } from './generalNeighborThreat.js';
import { secessionKeyCityWeights, secessionPreparationBorders } from './generalSecessionPosts.js';

const HOSTILE_RELATION = -60;
const BORDER_CITY_KM = 80;
const HOSTILE_WEIGHT = 2;
const PREPARATION_WEIGHT = 2.5;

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

function reinforcedBorders(world, goals) {
  const prepared = new Set(goals.filter((goal) => goal.kind === 'prepare_attack').map((goal) => Number(goal.params.targetStateId)));
  const friendly = friendlyStates(world);
  return [...borderCellsByNeighbor(world, friendly)].flatMap(([id, cells]) => {
    const bloc = blocKey(world, id);
    if (friendly.has(bloc)) return [];
    const preparing = prepared.has(id) || prepared.has(bloc);
    const relation = Math.min(world.relationOf?.(world.stateId, id) ?? 0, world.relationOf?.(world.stateId, bloc) ?? 0);
    if (!preparing && relation > HOSTILE_RELATION) return [];
    const name = world.stateNames?.[id] ?? `država #${id}`;
    return [{
      cells: [...cells],
      weight: preparing ? PREPARATION_WEIGHT : HOSTILE_WEIGHT,
      reason: preparing ? `${name} (priprema napada)` : `${name} (odnos ${Math.round(relation)})`
    }];
  });
}

function buildCityPosts(world, goals) {
  const borders = [...reinforcedBorders(world, goals), ...secessionPreparationBorders(world)];
  const keyCities = secessionKeyCityWeights(world);
  return world.cities
    .filter((city) => world.ownStates.has(holderOf(world, city.cell)))
    .map((city) => {
      const nearby = borders.filter(({ cells }) => cells.some((cell) => distanceKm(world, city.cell, cell) <= BORDER_CITY_KM));
      return {
        cityId: city.id, center: city.cell, label: city.name,
        weight: Math.max(1, keyCities.get(city.id)?.weight ?? 1, ...nearby.map(({ weight }) => weight)),
        reasons: [...nearby.map(({ reason }) => reason), ...(keyCities.has(city.id) ? [keyCities.get(city.id).reason] : [])],
        count: 0, quota: 0
      };
    })
    .sort((left, right) => left.cityId - right.cityId);
}

export { borderCellsByNeighbor, buildCityPosts, friendlyStates };

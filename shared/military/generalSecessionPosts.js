import { neighborIndex } from '../map/hexGrid.js';
import { holderOf } from './generalGeometry.js';

// Priprema republike za nezavisnost (Issue #378, REQ-SW-896): world.secessionPrep = { level 0..1, hostileIds }.
// Gradovi uz granicu sa KF i clanicama dobijaju do 1.8x tezine, a najveci gradovi (prijestonica i centri) do 1.5x,
// srazmjerno jacini pripreme. Bez pripreme (null, nivo 0) raspored se ne mijenja.
const BORDER_BOOST = 0.8;
const KEY_CITY_BOOST = 0.5;
const KEY_CITIES = 3;

function prepLevel(world) {
  const level = Number(world.secessionPrep?.level) || 0;
  return level > 0 && world.secessionPrep.hostileIds?.length ? level : 0;
}

// Svoje celije uz drzavu KF ili clanicu iste KF: [{ cells, weight, reason }] (isti oblik kao granice u generalPeacePosts).
function secessionPreparationBorders(world) {
  const level = prepLevel(world);
  if (!level) return [];
  const hostile = new Set(world.secessionPrep.hostileIds.map(Number));
  const cells = new Set();
  for (const [cell, holder] of world.holderByCell) {
    if (!world.ownStates.has(Number(holder))) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(world.grid, Number(cell), direction);
      if (next >= 0 && hostile.has(holderOf(world, next))) {
        cells.add(Number(cell));
        break;
      }
    }
  }
  if (!cells.size) return [];
  return [{
    cells: [...cells],
    weight: Math.round((1 + BORDER_BOOST * level) * 100) / 100,
    reason: `granica sa KF (priprema za nezavisnost ${Math.round(level * 100)}%)`
  }];
}

// Tezine kljucnih gradova (po broju stanovnika): Map(cityId -> { weight, reason }).
function secessionKeyCityWeights(world) {
  const level = prepLevel(world);
  if (!level) return new Map();
  const weight = Math.round((1 + KEY_CITY_BOOST * level) * 100) / 100;
  return new Map([...world.cities]
    .filter((city) => world.ownStates.has(holderOf(world, city.cell)))
    .sort((left, right) => (right.population ?? 0) - (left.population ?? 0) || left.id - right.id)
    .slice(0, KEY_CITIES)
    .map((city) => [city.id, { weight, reason: `ključni grad (priprema za nezavisnost ${Math.round(level * 100)}%)` }]));
}

export { secessionKeyCityWeights, secessionPreparationBorders };

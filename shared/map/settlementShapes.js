import { cellCenterX, cellCenterY } from './hexGrid.js';
import { createRandom } from './prng.js';

// Naselja (REQ-SW-339): grupa blokova oko centra grada; broj blokova i poluprecnik rastu sa
// brojem stanovnika kroz 5 velicina.
const SETTLEMENT_CLASSES = Object.freeze([
  { maxPopulation: 20000, blocks: 3, radius: 0.35 },
  { maxPopulation: 50000, blocks: 6, radius: 0.5 },
  { maxPopulation: 100000, blocks: 10, radius: 0.7 },
  { maxPopulation: 250000, blocks: 16, radius: 0.95 },
  { maxPopulation: Infinity, blocks: 24, radius: 1.3 }
]);

function resolveSettlementClass(population) {
  const value = Math.max(0, Number(population) || 0);
  const index = SETTLEMENT_CLASSES.findIndex((entry) => value <= entry.maxPopulation);
  return index < 0 ? SETTLEMENT_CLASSES.length - 1 : index;
}

// Blokovi su gusci ka centru; prvi blok je uvijek u centru.
function buildSettlement(grid, city, seed) {
  const sizeClass = resolveSettlementClass(city.population);
  const { blocks: count, radius } = SETTLEMENT_CLASSES[sizeClass];
  const random = createRandom(`${seed}:settlement:${city.id}`);
  const x = cellCenterX(grid, city.cell);
  const y = cellCenterY(grid, city.cell);
  const streetAngle = random() * Math.PI;
  const blocks = Array.from({ length: count }, (_, index) => {
    const angle = random() * Math.PI * 2;
    const distance = index === 0 ? 0 : radius * Math.pow(random(), 0.75);
    const size = (0.1 + random() * 0.08) * (1 + sizeClass * 0.08);
    return {
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance,
      w: size * (1 + random() * 0.6),
      h: size,
      angle: streetAngle + (random() < 0.5 ? 0 : Math.PI / 2)
    };
  });
  return { cityId: city.id, x, y, sizeClass, radius, isCapital: Boolean(city.isCapital), blocks };
}

function buildSettlements(grid, cities, seed) {
  return cities.map((city) => buildSettlement(grid, city, seed));
}

export { SETTLEMENT_CLASSES, buildSettlements, resolveSettlementClass };

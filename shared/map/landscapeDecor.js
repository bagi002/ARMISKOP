import { cellCenterX, cellCenterY, neighborIndex } from './hexGrid.js';
import { createRandom, deriveIntegerSeed, hashString } from './prng.js';
import { fractalNoise } from './valueNoise.js';

// Sume i talasi (REQ-SW-337, REQ-SW-343): samo izgled, deterministicki iz seed-a detalja i gradova.
// Sume su vece povezane povrsine (niska frekvencija suma, bez komadica manjih od MIN_FOREST_PATCH celija);
// rucno dodate i obrisane celije cetkom se primjenjuju na kraju.
const FOREST_NOISE_SCALE_MIN = 0.05;
const FOREST_NOISE_SCALE_MAX = 0.2;
const CITY_CLEARING_RADIUS = 3;
const CITY_CLEARING_PENALTY = 0.25;
const MIN_FOREST_PATCH = 4;
const CROWNS_PER_CELL = 7;
const WAVE_MAX_DISTANCE = 3;
const WAVE_EVERY = 6;

// Udaljenost (u celijama) od najblizeg grada, samo do CITY_CLEARING_RADIUS.
function cityDistances(domain, cityLocals) {
  const distance = new Map(cityLocals.map((local) => [local, 0]));
  const queue = [...cityLocals];
  for (let head = 0; head < queue.length; head += 1) {
    const local = queue[head];
    const next = distance.get(local) + 1;
    if (next > CITY_CLEARING_RADIUS) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor < 0 || distance.has(neighbor)) continue;
      distance.set(neighbor, next);
      queue.push(neighbor);
    }
  }
  return distance;
}

// Komponente sume manje od MIN_FOREST_PATCH celija se brisu (rasute mrlje izgledaju kao greska).
function removeSmallPatches(domain, forestSet) {
  const seen = new Set();
  for (const start of forestSet) {
    if (seen.has(start)) continue;
    const component = [start];
    seen.add(start);
    for (let head = 0; head < component.length; head += 1) {
      for (let direction = 0; direction < 6; direction += 1) {
        const neighbor = domain.neighbors[component[head] * 6 + direction];
        if (neighbor >= 0 && forestSet.has(neighbor) && !seen.has(neighbor)) {
          seen.add(neighbor);
          component.push(neighbor);
        }
      }
    }
    if (component.length < MIN_FOREST_PATCH) component.forEach((local) => forestSet.delete(local));
  }
}

function generateForestLocals(field, cityLocals, params) {
  const { domain } = field;
  const citySet = new Set(cityLocals);
  const distance = cityDistances(domain, cityLocals);
  const noiseSeed = deriveIntegerSeed(field.seed, 'forest');
  const scale = FOREST_NOISE_SCALE_MAX - (FOREST_NOISE_SCALE_MAX - FOREST_NOISE_SCALE_MIN) * params.forestPatchSize;
  const scored = [];
  for (let local = 0; local < domain.count; local += 1) {
    if (citySet.has(local)) continue;
    const near = distance.get(local);
    const penalty = near === undefined ? 0 : CITY_CLEARING_PENALTY * (1 - near / (CITY_CLEARING_RADIUS + 1));
    scored.push({ local, score: fractalNoise(domain.x[local] * scale, domain.y[local] * scale, noiseSeed, 3) - penalty });
  }
  scored.sort((left, right) => right.score - left.score || left.local - right.local);
  const forestSet = new Set(scored.slice(0, Math.round(domain.count * params.forestShare)).map((entry) => entry.local));
  removeSmallPatches(domain, forestSet);
  return forestSet;
}

// Krosnje na resetki unutar celije uz pomak, da suma djeluje gusto, a ne kao tackice.
function buildCrowns(field, forestLocals) {
  const { domain } = field;
  const crowns = [];
  for (const local of forestLocals) {
    const random = createRandom(`${field.seed}:forest:${domain.cells[local]}`);
    for (let index = 0; index < CROWNS_PER_CELL; index += 1) {
      const angle = (index / CROWNS_PER_CELL) * Math.PI * 2 + random() * 0.8;
      const radius = index === 0 ? random() * 0.15 : 0.35 + random() * 0.4;
      crowns.push([domain.x[local] + Math.cos(angle) * radius, domain.y[local] + Math.sin(angle) * radius, 0.2 + random() * 0.1]);
    }
  }
  return crowns;
}

function buildForests(field, cityCells, settings) {
  const { domain } = field;
  const cityLocals = cityCells.map((cell) => domain.localByCell.get(Number(cell))).filter((local) => local !== undefined);
  const forestSet = generateForestLocals(field, cityLocals, settings.params);
  for (const cell of settings.edits.forests.added) {
    const local = domain.localByCell.get(cell);
    if (local !== undefined) forestSet.add(local);
  }
  for (const cell of settings.edits.forests.removed) forestSet.delete(domain.localByCell.get(cell));
  const forestLocals = [...forestSet].sort((left, right) => left - right);
  return { cells: forestLocals.map((local) => domain.cells[local]), crowns: buildCrowns(field, forestLocals) };
}

// Talasi u moru 1-3 celije od kopna, oko svake seste celije.
function buildWaves(field) {
  const { grid, landSet } = field;
  const distance = new Map();
  const queue = [];
  for (const cell of landSet) {
    distance.set(cell, 0);
    queue.push(cell);
  }
  const waves = [];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    const next = distance.get(cell) + 1;
    if (next > WAVE_MAX_DISTANCE) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      if (neighbor < 0 || distance.has(neighbor)) continue;
      distance.set(neighbor, next);
      queue.push(neighbor);
      if (hashString(`${field.seed}:wave:${neighbor}`) % WAVE_EVERY === 0) {
        waves.push([cellCenterX(grid, neighbor), cellCenterY(grid, neighbor)]);
      }
    }
  }
  return waves;
}

export { buildForests, buildWaves };

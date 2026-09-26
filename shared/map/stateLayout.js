import { deriveIntegerSeed } from './prng.js';
import { fractalNoise } from './valueNoise.js';
import { findNearestLocal, fromNormalizedPoint } from './domainContext.js';
import { repairConnectivity, repairQuotas } from './layoutRepair.js';

const HEX_AREA_TO_RADIUS_SQUARED = (3 * Math.sqrt(3)) / 2 / Math.PI;
const MAX_ITERATIONS = 90;

// Iskrivljene koordinate daju nepravilne, prirodne granice izmedju drzava.
function createWarp(domain, seed) {
  const amplitude = 2.5 + Math.sqrt(domain.count) / 8;
  const frequency = 1 / (amplitude * 2.4);
  const fineAmplitude = 1.4;
  const fineFrequency = 1 / 3.5;
  const seedX = deriveIntegerSeed(seed, 'warp-x');
  const seedY = deriveIntegerSeed(seed, 'warp-y');
  const fineSeedX = deriveIntegerSeed(seed, 'fine-warp-x');
  const fineSeedY = deriveIntegerSeed(seed, 'fine-warp-y');
  const offset = (value, noiseSeed, scale, noiseFrequency, x, y) => value
    + scale * 2 * (fractalNoise(x * noiseFrequency, y * noiseFrequency, noiseSeed, 3) - 0.5);

  return (x, y) => ({
    x: offset(offset(x, seedX, amplitude, frequency, x, y), fineSeedX, fineAmplitude, fineFrequency, x, y),
    y: offset(offset(y, seedY, amplitude, frequency, x, y), fineSeedY, fineAmplitude, fineFrequency, x, y)
  });
}

function assignOwners(warped, sites, weights, owners, counts) {
  counts.fill(0);

  for (let local = 0; local < warped.x.length; local += 1) {
    let best = 0;
    let bestCost = Infinity;

    for (let site = 0; site < sites.length; site += 1) {
      const dx = warped.x[local] - sites[site].x;
      const dy = warped.y[local] - sites[site].y;
      const cost = dx * dx + dy * dy - weights[site];
      if (cost < bestCost) {
        bestCost = cost;
        best = site;
      }
    }

    owners[local] = best;
    counts[best] += 1;
  }
}

// Tezinski (power) raspored: tezine se podesavaju dok velicine drzava ne
// odgovaraju kvotama, pa se popravljaju povezanost i tacan broj celija.
function computeStateLayout({ domain, states, anchors, seed }) {
  const warp = createWarp(domain, seed);
  const warped = { x: new Float64Array(domain.count), y: new Float64Array(domain.count) };

  for (let local = 0; local < domain.count; local += 1) {
    const point = warp(domain.x[local], domain.y[local]);
    warped.x[local] = point.x;
    warped.y[local] = point.y;
  }

  const usedLocals = new Set();
  const anchorLocals = states.map((state) => {
    const point = fromNormalizedPoint(domain, anchors.get(state.key) ?? { x: 0.5, y: 0.5 });
    const local = findNearestLocal(domain, point.x, point.y, (candidate) => !usedLocals.has(candidate));
    usedLocals.add(local);
    return local;
  });
  const sites = anchorLocals.map((local) => ({ x: warped.x[local], y: warped.y[local] }));
  const quotas = states.map((state) => state.cellCount);
  const weights = new Float64Array(quotas.map((quota) => quota * HEX_AREA_TO_RADIUS_SQUARED));
  const owners = new Int32Array(domain.count);
  const counts = new Int32Array(states.length);
  const tolerance = Math.max(1, Math.round(domain.count * 0.003));

  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration += 1) {
    assignOwners(warped, sites, weights, owners, counts);
    let maxError = 0;

    for (let site = 0; site < states.length; site += 1) {
      const error = quotas[site] - counts[site];
      maxError = Math.max(maxError, Math.abs(error));
      weights[site] += error * 0.6 * HEX_AREA_TO_RADIUS_SQUARED;
    }

    if (maxError <= tolerance) break;
  }

  repairConnectivity(domain, owners, anchorLocals);
  repairQuotas(domain, owners, quotas, anchorLocals);
  return { owners, anchorLocals };
}

export { computeStateLayout };

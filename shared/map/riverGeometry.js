import { chaikinOpen } from './boundarySmoothing.js';
import { SQRT3 } from './hexGrid.js';
import { createRandom, deriveIntegerSeed } from './prng.js';
import { valueNoise } from './valueNoise.js';

// Oblik rijeka i jezera (REQ-SW-336, REQ-SW-344): glatko vijuganje iz suma (ne slucajni cik-cak),
// sirina po protoku, jezero kao nepravilna elipsa; rucno nacrtane rijeke se samo izglade.
const SEA_DIRECTION_DEGREES = [0, -60, -120, 180, 120, 60];
const MEANDER_AMPLITUDE = 0.8;
const MANUAL_MIN_WIDTH = 0.1;
const MANUAL_MAX_WIDTH = 0.42;

function riverWidth(flowValue) {
  return Math.min(0.5, 0.07 + 0.022 * Math.sqrt(Math.max(0, flowValue)));
}

function seaOutlet(domain, local, direction) {
  const angle = SEA_DIRECTION_DEGREES[Math.max(0, direction)] * (Math.PI / 180);
  return [domain.x[local] + Math.cos(angle) * SQRT3 * 0.55, domain.y[local] + Math.sin(angle) * SQRT3 * 0.55];
}

// Pomak okomito na tok iz glatkog suma: susjedne tacke se pomjeraju slicno, pa rijeka vijuga u lukovima.
function meanderPoints(points, meander, seed) {
  const noiseSeed = deriveIntegerSeed(seed, 'meander');
  return points.map((point, index) => {
    if (index === 0 || index === points.length - 1) return point;
    const [px, py] = points[index - 1];
    const [nx, ny] = points[index + 1];
    const length = Math.hypot(nx - px, ny - py) || 1;
    const offset = (valueNoise(point[0] * 0.45, point[1] * 0.45, noiseSeed) - 0.5) * 2 * MEANDER_AMPLITUDE * meander;
    return [point[0] - ((ny - py) / length) * offset, point[1] + ((nx - px) / length) * offset];
  });
}

function spreadWidths(points, rawWidths) {
  return points.map((_, index) => rawWidths[Math.round((index / Math.max(1, points.length - 1)) * (rawWidths.length - 1))]);
}

function labelPointOf(points) {
  if (points.length < 3) {
    const [[ax, ay], [bx, by]] = [points[0], points[points.length - 1]];
    return { x: (ax + bx) / 2, y: (ay + by) / 2, angle: 0 };
  }
  const index = Math.max(1, Math.min(points.length - 2, Math.floor(points.length * 0.45)));
  const [ax, ay] = points[index - 1];
  const [bx, by] = points[index + 1];
  let angle = Math.atan2(by - ay, bx - ax);
  if (angle > Math.PI / 2) angle -= Math.PI;
  if (angle < -Math.PI / 2) angle += Math.PI;
  return { x: points[index][0], y: points[index][1], angle };
}

function polylineLength(points) {
  let length = 0;
  for (let index = 1; index < points.length; index += 1) {
    length += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
  }
  return length;
}

// raw: tacke centara celija (+ usce/spoj), rawWidths poravnate sa njima.
function generatedRiverShape(raw, rawWidths, meander, seed) {
  const meandered = raw.length > 2 ? meanderPoints(raw, meander, seed) : raw;
  const points = meandered.length > 2 ? chaikinOpen(meandered, 3) : meandered;
  return { points, widths: spreadWidths(points, rawWidths), label: labelPointOf(points) };
}

// Rucna rijeka: crta se od izvora ka usucu, pa se siri niz tok.
function manualRiverShape(rawPoints) {
  const points = rawPoints.length > 2 ? chaikinOpen(rawPoints, 2) : rawPoints;
  const maxWidth = Math.min(MANUAL_MAX_WIDTH, MANUAL_MIN_WIDTH + polylineLength(rawPoints) * 0.012);
  const widths = points.map((_, index) => MANUAL_MIN_WIDTH + (maxWidth - MANUAL_MIN_WIDTH) * (index / Math.max(1, points.length - 1)));
  return { points, widths, label: labelPointOf(points) };
}

function chaikinClosedPoints(points) {
  return points.flatMap((point, index) => {
    const next = points[(index + 1) % points.length];
    return [[point[0] * 0.75 + next[0] * 0.25, point[1] * 0.75 + next[1] * 0.25], [point[0] * 0.25 + next[0] * 0.75, point[1] * 0.25 + next[1] * 0.75]];
  });
}

function lakeShape(x, y, seedText, size = 1) {
  const random = createRandom(seedText);
  const angle = random() * Math.PI;
  const radiusX = (0.8 + random() * 0.4) * size;
  const radiusY = (0.55 + random() * 0.25) * size;
  const points = Array.from({ length: 10 }, (_, index) => {
    const theta = (index / 10) * Math.PI * 2;
    const jitter = 0.8 + random() * 0.35;
    const localX = Math.cos(theta) * radiusX * jitter;
    const localY = Math.sin(theta) * radiusY * jitter;
    return [x + localX * Math.cos(angle) - localY * Math.sin(angle), y + localX * Math.sin(angle) + localY * Math.cos(angle)];
  });
  return chaikinClosedPoints(chaikinClosedPoints(points));
}

export { generatedRiverShape, lakeShape, manualRiverShape, riverWidth, seaOutlet };

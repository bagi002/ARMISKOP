import { createRandom } from './prng.js';
import { findNearestLocal, fromNormalizedPoint, toNormalizedPoint } from './domainContext.js';

const HEX_AREA_TO_RADIUS_SQUARED = (3 * Math.sqrt(3)) / 2 / Math.PI;
const ITERATIONS = 180;

function pairKey(left, right) {
  return left < right ? `${left}|${right}` : `${right}|${left}`;
}

function buildLinks(states, wishes) {
  const links = new Set(wishes.map(([left, right]) => pairKey(left, right)));
  states.forEach((left) => states.forEach((right) => {
    if (left.key !== right.key && left.groupKey && left.groupKey === right.groupKey) links.add(pairKey(left.key, right.key));
  }));
  return links;
}

function placeInitial(domain, states, locked, random) {
  const positions = new Map();
  const radius = (state) => Math.sqrt(state.cellCount * HEX_AREA_TO_RADIUS_SQUARED);

  states.forEach((state) => {
    if (locked.has(state.key)) positions.set(state.key, fromNormalizedPoint(domain, locked.get(state.key)));
  });

  [...states].sort((left, right) => right.cellCount - left.cellCount).forEach((state) => {
    if (positions.has(state.key)) return;
    let best = null;
    let bestScore = -Infinity;
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const local = Math.floor(random() * domain.count);
      const candidate = { x: domain.x[local], y: domain.y[local] };
      let score = Infinity;
      for (const [key, point] of positions) {
        const other = states.find((entry) => entry.key === key);
        const distance = Math.hypot(candidate.x - point.x, candidate.y - point.y);
        score = Math.min(score, distance / (radius(state) + radius(other)));
      }
      if (positions.size === 0) {
        score = -Math.hypot(
          candidate.x - domain.bounds.minX - domain.bounds.width / 2,
          candidate.y - domain.bounds.minY - domain.bounds.height / 2
        );
      }
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
    positions.set(state.key, best);
  });

  return positions;
}

function snapToLand(domain, point) {
  const local = findNearestLocal(domain, point.x, point.y);
  return { x: domain.x[local], y: domain.y[local] };
}

// Sile: povezane drzave (zeljeni susedi, iste konfederacije) se privlace do
// dodira, ostale se odbijaju; zakljucane drzave se ne pomeraju.
function computeAutoAnchors({ domain, states, wishes = [], locked = new Map(), seed }) {
  const random = createRandom(`${seed}:anchors`);
  const positions = placeInitial(domain, states, locked, random);
  const links = buildLinks(states, wishes);
  const radius = new Map(states.map((state) => [state.key, Math.sqrt(state.cellCount * HEX_AREA_TO_RADIUS_SQUARED)]));

  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
    const cooling = 1 - iteration / ITERATIONS;
    const deltas = new Map(states.map((state) => [state.key, { x: 0, y: 0 }]));

    states.forEach((left, leftIndex) => states.slice(leftIndex + 1).forEach((right) => {
      const a = positions.get(left.key);
      const b = positions.get(right.key);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.max(0.01, Math.hypot(dx, dy));
      const desired = (radius.get(left.key) + radius.get(right.key)) * 0.95;
      const linked = links.has(pairKey(left.key, right.key));
      const force = linked ? (distance - desired) * 0.06 : Math.min(0, distance - desired * 1.15) * 0.1;
      deltas.get(left.key).x += (dx / distance) * force;
      deltas.get(left.key).y += (dy / distance) * force;
      deltas.get(right.key).x -= (dx / distance) * force;
      deltas.get(right.key).y -= (dy / distance) * force;
    }));

    states.forEach((state) => {
      if (locked.has(state.key)) return;
      const point = positions.get(state.key);
      const delta = deltas.get(state.key);
      const next = {
        x: Math.min(domain.bounds.minX + domain.bounds.width, Math.max(domain.bounds.minX, point.x + delta.x * cooling)),
        y: Math.min(domain.bounds.minY + domain.bounds.height, Math.max(domain.bounds.minY, point.y + delta.y * cooling))
      };
      positions.set(state.key, iteration % 30 === 29 ? snapToLand(domain, next) : next);
    });
  }

  return new Map(states.map((state) => {
    const point = locked.has(state.key) ? positions.get(state.key) : snapToLand(domain, positions.get(state.key));
    return [state.key, toNormalizedPoint(domain, point.x, point.y)];
  }));
}

export { computeAutoAnchors };

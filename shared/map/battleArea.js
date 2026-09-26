import { DEFAULT_FRONT_WIDTH, MAX_FRONT_WIDTH, MIN_FRONT_WIDTH } from './constants.js';
import { PriorityQueue } from './priorityQueue.js';
import { findNearestLocal } from './domainContext.js';

const TANGENT_RADIUS = 9;

function hasNeighborHolder(domain, holders, local, stateId) {
  for (let direction = 0; direction < 6; direction += 1) {
    const neighbor = domain.neighbors[local * 6 + direction];
    if (neighbor >= 0 && holders[neighbor] === stateId) return neighbor;
  }
  return -1;
}

// Pravac granice oko tacke: glavna osa pogranicnih celija (bez trigonometrije).
function resolveBorderAxes(domain, borderLocals, defenderLocal, attackerLocal) {
  const near = borderLocals.filter((local) => Math.hypot(domain.x[local] - domain.x[defenderLocal], domain.y[local] - domain.y[defenderLocal]) <= TANGENT_RADIUS);
  const meanX = near.reduce((sum, local) => sum + domain.x[local], 0) / near.length;
  const meanY = near.reduce((sum, local) => sum + domain.y[local], 0) / near.length;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  near.forEach((local) => {
    const dx = domain.x[local] - meanX;
    const dy = domain.y[local] - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  });
  const inward = { x: domain.x[defenderLocal] - domain.x[attackerLocal], y: domain.y[defenderLocal] - domain.y[attackerLocal] };
  let tangent = { x: -inward.y, y: inward.x };

  if (near.length >= 3 && sxx + syy > 0) {
    const lambda = (sxx + syy) / 2 + Math.sqrt(((sxx - syy) / 2) ** 2 + sxy * sxy);
    tangent = Math.abs(sxy) > 1e-9 ? { x: sxy, y: lambda - sxx } : (sxx >= syy ? { x: 1, y: 0 } : { x: 0, y: 1 });
  }

  const length = Math.hypot(tangent.x, tangent.y) || 1;
  tangent = { x: tangent.x / length, y: tangent.y / length };
  let normal = { x: -tangent.y, y: tangent.x };
  if (normal.x * inward.x + normal.y * inward.y < 0) normal = { x: -normal.x, y: -normal.y };
  return { tangent, normal };
}

function growArea({ domain, holders, reserved, ownerId, enemyId, startLocal, axes, width, count }) {
  const priority = (local) => {
    const vx = domain.x[local] - domain.x[startLocal];
    const vy = domain.y[local] - domain.y[startLocal];
    const along = (vx * axes.tangent.x + vy * axes.tangent.y) / width;
    const depth = vx * axes.normal.x + vy * axes.normal.y;
    return Math.sqrt(along * along + depth * depth * (depth < 0 ? 4 : 1));
  };
  const allowed = (local) => local >= 0 && holders[local] === ownerId && !reserved.has(local);
  const queue = new PriorityQueue();
  const seen = new Set([startLocal]);
  const area = [];
  const cost = new Map();
  queue.push(startLocal, 0);

  while (queue.size > 0 && area.length < count) {
    const local = queue.pop();
    area.push(local);
    cost.set(local, priority(local));
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (!allowed(neighbor) || seen.has(neighbor)) continue;
      seen.add(neighbor);
      queue.push(neighbor, priority(neighbor));
    }
  }

  return orderByDepth(domain, holders, area, enemyId, cost);
}

// Front napreduje od granice ka dubini: redosled po udaljenosti od protivnika.
function orderByDepth(domain, holders, area, enemyId, cost) {
  const inArea = new Set(area);
  const depth = new Map();
  const queue = area.filter((local) => hasNeighborHolder(domain, holders, local, enemyId) >= 0);
  queue.forEach((local) => depth.set(local, 0));

  for (let head = 0; head < queue.length; head += 1) {
    const local = queue[head];
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor < 0 || !inArea.has(neighbor) || depth.has(neighbor)) continue;
      depth.set(neighbor, depth.get(local) + 1);
      queue.push(neighbor);
    }
  }

  return [...area].sort((left, right) => (depth.get(left) ?? 1e9) - (depth.get(right) ?? 1e9)
    || cost.get(left) - cost.get(right) || left - right);
}

function clampFrontWidth(value) {
  const width = value === null || value === undefined || value === '' ? Number.NaN : Number(value);
  return Number.isFinite(width) ? Math.min(MAX_FRONT_WIDTH, Math.max(MIN_FRONT_WIDTH, width)) : DEFAULT_FRONT_WIDTH;
}

// Podrucje napada (zemlja odbrane iza izabranog dela granice) i zaledje napadaca.
function computeBattleAreas({ domain, holders, attackerStateId, defenderStateId, anchor, widthFactor, targetCellCount, backlineCellCount, reserved = new Set() }) {
  const borderDefender = [];
  for (let local = 0; local < domain.count; local += 1) {
    if (holders[local] === defenderStateId && hasNeighborHolder(domain, holders, local, attackerStateId) >= 0) borderDefender.push(local);
  }
  if (borderDefender.length === 0) return { error: 'no_border' };

  const freeBorder = new Set(borderDefender.filter((local) => !reserved.has(local)));
  if (freeBorder.size === 0) return { error: 'border_reserved' };

  const defenderLocal = findNearestLocal(domain, Number(anchor?.x), Number(anchor?.y), (local) => freeBorder.has(local));
  const attackerLocal = hasNeighborHolder(domain, holders, defenderLocal, attackerStateId);
  const axes = resolveBorderAxes(domain, borderDefender, defenderLocal, attackerLocal);
  const width = clampFrontWidth(widthFactor);
  const common = { domain, holders, reserved, axes, width };
  const target = growArea({ ...common, ownerId: defenderStateId, enemyId: attackerStateId, startLocal: defenderLocal, count: targetCellCount });
  const backline = reserved.has(attackerLocal) ? [] : growArea({
    ...common,
    ownerId: attackerStateId,
    enemyId: defenderStateId,
    startLocal: attackerLocal,
    axes: { tangent: axes.tangent, normal: { x: -axes.normal.x, y: -axes.normal.y } },
    count: backlineCellCount
  });

  return {
    target,
    backline,
    defenderLocal,
    attackerLocal,
    width,
    targetShortfall: Math.max(0, targetCellCount - target.length),
    backlineShortfall: Math.max(0, backlineCellCount - backline.length)
  };
}

export { clampFrontWidth, computeBattleAreas };

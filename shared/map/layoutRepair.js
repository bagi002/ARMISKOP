import { isSimpleForOwner } from './domainContext.js';

function labelComponents(domain, owners) {
  const component = new Int32Array(domain.count).fill(-1);
  const components = [];

  for (let start = 0; start < domain.count; start += 1) {
    if (component[start] >= 0 || owners[start] < 0) continue;
    const id = components.length;
    const stack = [start];
    const cells = [];
    component[start] = id;

    while (stack.length > 0) {
      const local = stack.pop();
      cells.push(local);
      for (let direction = 0; direction < 6; direction += 1) {
        const neighbor = domain.neighbors[local * 6 + direction];
        if (neighbor < 0 || component[neighbor] >= 0 || owners[neighbor] !== owners[start]) continue;
        component[neighbor] = id;
        stack.push(neighbor);
      }
    }

    components.push({ owner: owners[start], cells });
  }

  return { component, components };
}

function floodUnassigned(domain, owners) {
  const queue = [];
  for (let local = 0; local < domain.count; local += 1) {
    if (owners[local] >= 0) queue.push(local);
  }

  for (let head = 0; head < queue.length; head += 1) {
    const local = queue[head];
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor < 0 || owners[neighbor] >= 0) continue;
      owners[neighbor] = owners[local];
      queue.push(neighbor);
    }
  }
}

// Svaka drzava zadrzava samo svoj glavni deo; odvojeni komadi pripadaju susedima.
function repairConnectivity(domain, owners, anchorLocals) {
  const stateCount = anchorLocals.length;
  const present = new Uint8Array(stateCount);
  for (let local = 0; local < domain.count; local += 1) present[owners[local]] = 1;
  anchorLocals.forEach((anchor, state) => {
    if (!present[state]) owners[anchor] = state;
  });

  const { component, components } = labelComponents(domain, owners);
  const keep = new Int32Array(stateCount).fill(-1);

  components.forEach((entry, id) => {
    const current = keep[entry.owner];
    if (current < 0 || entry.cells.length > components[current].cells.length) keep[entry.owner] = id;
  });
  anchorLocals.forEach((anchor, state) => {
    if (owners[anchor] === state) keep[state] = component[anchor];
  });

  for (let local = 0; local < domain.count; local += 1) {
    if (keep[owners[local]] !== component[local]) owners[local] = -1;
  }

  floodUnassigned(domain, owners);
  assignIsolatedParts(domain, owners, anchorLocals);
}

// Delovi domena bez veze sa ostatkom (npr. odvojena teritorija) idu najblizoj drzavi.
function assignIsolatedParts(domain, owners, anchorLocals) {
  for (let local = 0; local < domain.count; local += 1) {
    if (owners[local] >= 0) continue;
    let bestState = 0;
    let bestDistance = Infinity;
    anchorLocals.forEach((anchor, state) => {
      const distance = distanceSquared(domain, local, anchor);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestState = state;
      }
    });
    owners[local] = bestState;
    floodUnassigned(domain, owners);
  }
}

function collectStateAdjacency(domain, owners, stateCount) {
  const adjacency = Array.from({ length: stateCount }, () => new Set());
  for (let local = 0; local < domain.count; local += 1) {
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor >= 0 && owners[neighbor] !== owners[local]) adjacency[owners[local]].add(owners[neighbor]);
    }
  }
  return adjacency;
}

function findPath(adjacency, from, isTarget, blocked) {
  const previous = new Map([[from, -1]]);
  const queue = [from];

  for (let head = 0; head < queue.length; head += 1) {
    const state = queue[head];
    if (state !== from && isTarget(state)) {
      const path = [state];
      while (previous.get(path[0]) !== -1) path.unshift(previous.get(path[0]));
      return path;
    }
    for (const next of [...adjacency[state]].sort((a, b) => a - b)) {
      if (previous.has(next) || blocked.has(`${state}>${next}`)) continue;
      previous.set(next, state);
      queue.push(next);
    }
  }

  return null;
}

function hasNeighborOwner(domain, owners, local, owner) {
  for (let direction = 0; direction < 6; direction += 1) {
    const neighbor = domain.neighbors[local * 6 + direction];
    if (neighbor >= 0 && owners[neighbor] === owner) return true;
  }
  return false;
}

function distanceSquared(domain, left, right) {
  const dx = domain.x[left] - domain.x[right];
  const dy = domain.y[left] - domain.y[right];
  return dx * dx + dy * dy;
}

function moveCells(domain, owners, counts, from, to, amount, anchorLocals) {
  let moved = 0;

  while (moved < amount && counts[from] > 1) {
    const candidates = [];
    for (let local = 0; local < domain.count; local += 1) {
      if (owners[local] === from && hasNeighborOwner(domain, owners, local, to)) candidates.push(local);
    }
    const score = (local) => distanceSquared(domain, local, anchorLocals[from]) - distanceSquared(domain, local, anchorLocals[to]);
    candidates.sort((left, right) => score(right) - score(left) || left - right);
    let progress = false;

    for (const local of candidates) {
      if (moved >= amount || counts[from] <= 1) break;
      if (owners[local] !== from || !hasNeighborOwner(domain, owners, local, to)) continue;
      if (!isSimpleForOwner(domain, owners, local)) continue;
      owners[local] = to;
      counts[from] -= 1;
      counts[to] += 1;
      moved += 1;
      progress = true;
    }

    if (!progress) break;
  }

  return moved;
}

// Tacan broj celija: visak se lancem suseda prenosi do drzave kojoj fali.
function repairQuotas(domain, owners, quotas, anchorLocals) {
  const counts = new Int32Array(quotas.length);
  for (let local = 0; local < domain.count; local += 1) counts[owners[local]] += 1;
  const blocked = new Set();

  for (let guard = 0; guard < domain.count * 2; guard += 1) {
    let source = -1;
    for (let state = 0; state < quotas.length; state += 1) {
      if (counts[state] > quotas[state] && (source < 0 || counts[state] - quotas[state] > counts[source] - quotas[source])) source = state;
    }
    if (source < 0) return;

    const adjacency = collectStateAdjacency(domain, owners, quotas.length);
    const path = findPath(adjacency, source, (state) => counts[state] < quotas[state], blocked);
    if (!path) return;

    const target = path[path.length - 1];
    let amount = Math.min(counts[source] - quotas[source], quotas[target] - counts[target]);

    for (let hop = 0; hop < path.length - 1 && amount > 0; hop += 1) {
      const moved = moveCells(domain, owners, counts, path[hop], path[hop + 1], amount, anchorLocals);
      if (moved === 0) blocked.add(`${path[hop]}>${path[hop + 1]}`);
      amount = moved;
    }
  }
}

export { repairConnectivity, repairQuotas };

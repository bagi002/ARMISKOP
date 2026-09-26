function centroidFarthest(domain, holders, stateId) {
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (let local = 0; local < domain.count; local += 1) {
    if (holders[local] !== stateId) continue;
    sumX += domain.x[local];
    sumY += domain.y[local];
    count += 1;
  }
  let best = -1;
  let bestDistance = -1;
  for (let local = 0; local < domain.count; local += 1) {
    if (holders[local] !== stateId) continue;
    const distance = Math.hypot(domain.x[local] - sumX / count, domain.y[local] - sumY / count);
    if (distance > bestDistance) {
      bestDistance = distance;
      best = local;
    }
  }
  return best;
}

// Celije koje prelaze sa jedne drzave na drugu: prvo zadate (podrucje bitke ili
// celije koje je rat promenio), zatim od zajednicke granice ka dubini.
function selectTransferLocals({ domain, holders, fromStateId, toStateId, count, preferredLocals = [] }) {
  const chosen = [];
  const chosenSet = new Set();
  const take = (local) => {
    chosen.push(local);
    chosenSet.add(local);
  };

  for (const local of preferredLocals) {
    if (chosen.length >= count) return chosen;
    if (holders[local] === fromStateId && !chosenSet.has(local)) take(local);
  }

  const isGainer = (local) => holders[local] === toStateId || chosenSet.has(local);
  const isCandidate = (local) => local >= 0 && holders[local] === fromStateId && !chosenSet.has(local);
  const visited = new Set();
  const queue = [];

  for (let local = 0; local < domain.count; local += 1) {
    if (!isCandidate(local)) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor >= 0 && isGainer(neighbor)) {
        queue.push(local);
        visited.add(local);
        break;
      }
    }
  }

  if (queue.length === 0) {
    const fallback = centroidFarthest(domain, holders, fromStateId);
    if (fallback >= 0 && !chosenSet.has(fallback)) {
      queue.push(fallback);
      visited.add(fallback);
    }
  }

  for (let head = 0; head < queue.length && chosen.length < count; head += 1) {
    const local = queue[head];
    take(local);
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (!isCandidate(neighbor) || visited.has(neighbor)) continue;
      visited.add(neighbor);
      queue.push(neighbor);
    }
  }

  return chosen;
}

export { selectTransferLocals };

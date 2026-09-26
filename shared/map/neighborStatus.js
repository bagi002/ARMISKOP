function collectOwnerNeighbors(domain, owners) {
  const neighbors = new Map();

  for (let local = 0; local < domain.count; local += 1) {
    const owner = owners[local];
    if (owner === null || owner === undefined) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor < 0) continue;
      const other = owners[neighbor];
      if (other === owner || other === null || other === undefined) continue;
      if (!neighbors.has(owner)) neighbors.set(owner, new Set());
      neighbors.get(owner).add(other);
    }
  }

  return neighbors;
}

function doOwnersBorder(domain, owners, left, right) {
  return Boolean(collectOwnerNeighbors(domain, owners).get(left)?.has(right));
}

function resolveWishStatus(wishes, neighbors) {
  return wishes.map(([left, right]) => ({ left, right, satisfied: Boolean(neighbors.get(left)?.has(right)) }));
}

export { collectOwnerNeighbors, doOwnersBorder, resolveWishStatus };

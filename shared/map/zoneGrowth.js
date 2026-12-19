import { createDomainContext, findNearestLocal } from './domainContext.js';
import { PriorityQueue } from './priorityQueue.js';

// Podjela skupa celija medju izvorima ponderisanim rastom (REQ-SW-1246). Svaki izvor krece iz celija
// svojih jedinica (ili tezista) i siri se po susjedstvu unutar skupa brzinom sqrt(snaga), pa povrsina zone raste priblizno
// srazmjerno snazi. Celiju dobija izvor koji prvi stigne; nedostizne celije (ostrva, eksklave) dobija
// najblizi izvor. Rezultat je particija: bez preklapanja, unija je ulazni skup, nista van njega.

function compareSources(left, right) {
  if (right.weight !== left.weight) return right.weight - left.weight;
  return String(left.id).localeCompare(String(right.id), 'en', { numeric: true });
}

function normalizeSources(sources) {
  return sources
    .filter((source) => Number.isFinite(source?.x) && Number.isFinite(source?.y))
    .map((source) => ({ ...source, weight: Math.max(1, Number(source.weight) || 0) }))
    .sort(compareSources);
}

// Polazne celije: celije na kojima stoje jedinice izvora (Issue #680: svaka jedinica je u zoni svoje
// formacije), a bez njih najbliza slobodna celija tezista. Jaci izvor bira prvi; celiju koju dijele
// jedinice dva izvora dobija jaci.
function placeSeeds(domain, ordered) {
  const used = new Set();
  return ordered.map((source) => {
    const own = (source.cells ?? [])
      .map((cell) => domain.localByCell.get(Number(cell)))
      .filter((local) => local !== undefined && !used.has(local));
    const unique = [...new Set(own)];
    if (unique.length) {
      unique.forEach((local) => used.add(local));
      return unique;
    }
    const local = findNearestLocal(domain, source.x, source.y, (candidate) => !used.has(candidate));
    if (local >= 0) used.add(local);
    return local >= 0 ? [local] : [];
  });
}

function growFromSeeds(domain, ordered, seeds) {
  const owner = new Int32Array(domain.count).fill(-1);
  const steps = ordered.map((source) => 1 / Math.sqrt(source.weight));
  const queue = new PriorityQueue();
  seeds.forEach((locals, index) => locals.forEach((local) => queue.push([local, index, 0], 0)));
  while (queue.size) {
    const [local, index, time] = queue.pop();
    if (owner[local] !== -1) continue;
    owner[local] = index;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = domain.neighbors[local * 6 + direction];
      if (next >= 0 && owner[next] === -1) queue.push([next, index, time + steps[index]], time + steps[index]);
    }
  }
  return owner;
}

function assignUnreached(domain, owner, seeds) {
  for (let local = 0; local < domain.count; local += 1) {
    if (owner[local] !== -1) continue;
    let best = -1;
    let bestDistance = Infinity;
    seeds.forEach((locals, index) => locals.forEach((seed) => {
      const distance = (domain.x[seed] - domain.x[local]) ** 2 + (domain.y[seed] - domain.y[local]) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }));
    owner[local] = best;
  }
}

// sources: [{ id, x, y, weight, cells? }] (x, y u koordinatama mape; cells: celije jedinica izvora).
// Vraca Map id -> sortiran niz celija; izvor bez polozaja (ili visak izvora preko broja celija) dobija prazan niz.
function partitionCells(grid, cells, sources) {
  const zones = new Map(sources.map((source) => [source.id, []]));
  const unique = [...new Set(cells.map(Number))].sort((left, right) => left - right);
  const ordered = normalizeSources(sources);
  if (!unique.length || !ordered.length) return zones;
  const domain = createDomainContext(grid, unique);
  const seeds = placeSeeds(domain, ordered);
  const owner = growFromSeeds(domain, ordered, seeds);
  assignUnreached(domain, owner, seeds);
  owner.forEach((index, local) => {
    if (index >= 0) zones.get(ordered[index].id).push(unique[local]);
  });
  return zones;
}

export { partitionCells };

import { MAP_KM_PER_UNIT, cellCenterX, cellCenterY } from '../map/index.js';
import { partitionCells } from '../map/zoneGrowth.js';
import { matchMinCost } from './minCostMatching.js';
import { planPeacePosts } from './peaceCityPosts.js';

// Raspored formacije po zadatom prostoru (REQ-SW-1377). Prostor se dijeli odozgo: svaka brigada dobija povezan dio srazmjeran
// broju svojih jedinica, pa svaka jedinica dio svoje brigade. Dijelove biraju tako da ukupan put bude najmanji.
// Dijelovi zavise samo od prostora i sastava, pa ponovljen raspored na mjestu ne pokreće nikoga.
const STAY_KM = 25;
const SPREAD_STEPS = 8;
const BALANCE_STEPS = 4;
const SETTLE_STEPS = 8;

const distance = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);
const listLeaves = (node) => (node.children ? node.children.flatMap(listLeaves) : [node]);

function meanOf(points) {
  return { x: points.reduce((sum, { x }) => sum + x, 0) / points.length, y: points.reduce((sum, { y }) => sum + y, 0) / points.length };
}

const nearest = (points, target, valueOf = (entry) => entry) => points.reduce((best, entry) => {
  const km = distance(valueOf(entry), target);
  return !best || km < best.km ? { entry, km } : best;
}, null)?.entry ?? null;

// Ravnomjerno raspoređene sredine: svaka nova je najdalja od postojećih, pa se nekoliko puta poravna.
function spreadCenters(points, count) {
  const middle = meanOf(points);
  const farthest = (score) => points.reduce((best, point) => (score(point) > score(best) ? point : best));
  let centers = [farthest((point) => distance(point, middle))];
  while (centers.length < count) {
    const taken = centers;
    centers = [...taken, farthest((point) => Math.min(...taken.map((center) => distance(point, center))))];
  }
  for (let step = 0; step < SPREAD_STEPS; step += 1) {
    const groups = centers.map(() => []);
    points.forEach((point) => groups[centers.indexOf(nearest(centers, point))].push(point));
    centers = groups.map((group, index) => (group.length ? meanOf(group) : centers[index]));
  }
  return centers;
}

function splitCells({ grid, pointOf }, cells, children) {
  if (children.length === 1) return new Map([[children[0].id, cells]]);
  const centers = spreadCenters(cells.map(pointOf), children.length);
  const placed = children.map((child) => {
    const leaves = listLeaves(child);
    return { id: child.id, weight: leaves.length, now: meanOf(leaves.map((leaf) => pointOf(leaf.cell))) };
  });
  const chosen = matchMinCost(placed.map(({ now, weight }) => centers.map((center) => distance(now, center) * weight)));
  let sources = placed.map(({ id, weight }, index) => ({ id, weight, ...centers[chosen[index]] }));
  let zones = null;
  for (let step = 0; step < BALANCE_STEPS; step += 1) {
    zones = partitionCells(grid, cells, sources);
    const current = zones;
    sources = sources.map((source) => (current.get(source.id).length ? { ...source, ...meanOf(current.get(source.id).map(pointOf)) } : source));
  }
  // Manje ćelija nego podređenih: višak dijeli cijeli prostor sa ostalima.
  children.forEach((child) => { if (!zones.get(child.id).length) zones.set(child.id, cells); });
  return zones;
}

// Mjesto jedinice: grad blizu sredine njenog dijela, a najveći grad prostora vrijedi kao da je triput bliži; bez grada sredina dijela. Rezervni sastav i avijacija stoje samo u gradu.
function choosePost({ pointOf, cities, taken, largest }, unit, cells) {
  const middle = meanOf(cells.map(pointOf));
  const own = new Set(cells);
  const isStaying = own.has(unit.cell) && distance(pointOf(unit.cell), middle) * MAP_KM_PER_UNIT <= STAY_KM && (!unit.needsCity || cities.some((city) => city.cell === unit.cell));
  if (isStaying) return { cell: unit.cell, cityId: cities.find((city) => city.cell === unit.cell)?.id ?? null, isStaying };
  const pick = (list) => {
    const score = (city) => distance(pointOf(city.cell), middle) / (1 + 2 * ((city.population ?? 0) / largest));
    return list.reduce((best, city) => (!best || score(city) < score(best) ? city : best), null);
  };
  const free = cities.filter((city) => !taken.has(city.cell));
  const city = pick(free.filter((entry) => own.has(entry.cell))) ?? (unit.needsCity ? pick(free) ?? pick(cities) : null);
  if (city) return { cell: city.cell, cityId: city.id, isStaying: city.cell === unit.cell };
  if (unit.needsCity) return null;
  const cell = nearest(cells, middle, pointOf);
  return { cell, cityId: null, isStaying: cell === unit.cell };
}

// Dvije jedinice iste formacije mijenjaju mjesta kada je tako ukupan put kraći, da jedinica ne napušta grad u koji ide druga.
function shortenTravel({ pointOf, isPeace }, units, posts) {
  const unitById = new Map(units.map((unit) => [unit.id, unit]));
  const travel = (unit, post) => distance(pointOf(unit.cell), pointOf(post.cell));
  const canHold = (unit, post) => !(unit.needsCity || isPeace) || post.cityId !== null;
  const own = posts.filter((post) => unitById.has(post.unitId));
  for (let isChanged = true; isChanged;) {
    isChanged = false;
    own.forEach((left, index) => own.slice(index + 1).forEach((right) => {
      const [first, second] = [unitById.get(left.unitId), unitById.get(right.unitId)];
      if (!canHold(first, right) || !canHold(second, left)) return;
      if (travel(first, right) + travel(second, left) >= travel(first, left) + travel(second, right) - 1e-6) return;
      [left.unitId, right.unitId] = [right.unitId, left.unitId];
      isChanged = true;
    }));
  }
  own.forEach((post) => { post.isStaying = unitById.get(post.unitId).cell === post.cell; });
}

// root: formacija { id, children: [formacija | jedinica] }; jedinica { id, cell, needsCity }; formacija sa own (ćelije) ima svoj
// prostor i ne dijeli ostatak. cells: svoje ćelije u prostoru; cities: [{ id, cell, population }] u prostoru.
// U miru (peace: { cities: svi svoji gradovi, occupants: ćelija -> tuđe jedinice u njoj }) svaka jedinica dobija grad (REQ-SW-1433).
// Vraća sectors (id -> ćelije), posts ({ unitId, cell, cityId, isStaying }) i stranded (jedinice kojima treba grad, a nema ga).
function deployOnce({ grid, cells, root, cities, peace = null }) {
  const pointOf = (cell) => ({ x: cellCenterX(grid, cell), y: cellCenterY(grid, cell) });
  const taken = new Set();
  const isPeace = Boolean(peace?.cities.length);
  const occupants = new Map(peace?.occupants);
  const context = { grid, pointOf, isPeace, cities, taken, largest: Math.max(1, ...cities.map((city) => city.population ?? 0)) };
  const result = { sectors: new Map(), posts: [], stranded: [] };
  const visit = (node, own) => {
    result.sectors.set(node.id, own);
    if (!node.children) {
      const post = choosePost(context, node, own);
      if (!post) return result.stranded.push(node.id);
      taken.add(post.cell);
      return result.posts.push({ unitId: node.id, ...post });
    }
    const children = node.children.filter((child) => listLeaves(child).length);
    const separate = children.filter((child) => child.own?.length);
    const reserved = new Set(separate.flatMap((child) => child.own));
    const shared = children.filter((child) => !separate.includes(child));
    const rest = own.filter((cell) => !reserved.has(cell));
    separate.forEach((child) => visit(child, child.own));
    if (shared.length) {
      const zones = splitCells(context, rest.length ? rest : own, shared);
      const settled = isPeace ? shared.filter((child) => !child.children) : [];
      settled.forEach((child) => result.sectors.set(child.id, zones.get(child.id)));
      result.posts.push(...planPeacePosts({ pointOf, parts: settled.map((unit) => ({ unit, cells: zones.get(unit.id) })), area: own, cities: peace?.cities ?? [], occupants }));
      shared.filter((child) => !settled.includes(child)).forEach((child) => visit(child, zones.get(child.id)));
    }
    shortenTravel(context, children.filter((child) => !child.children), result.posts);
    return undefined;
  };
  if (cells.length && listLeaves(root).length) visit(root, cells);
  return result;
}

const moveTo = (node, goals) => (node.children ? { ...node, children: node.children.map((child) => moveTo(child, goals)) }
  : { ...node, cell: goals.get(node.id) ?? node.cell, isAtBase: node.isAtBase && (goals.get(node.id) ?? node.cell) === node.cell });

const signatureOf = (plan) => plan.posts.map((post) => `${post.unitId}:${post.cell}`).sort().join();

// Dijelovi se biraju po tome gdje su jedinice, pa se raspored ponavlja sa novih mjesta dok se ne ustali: isti raspored zadat
// jedinicama koje su već na mjestu tada ne pokreće nikoga. Ako se smjenjuje nekoliko rasporeda, uvijek se uzima isti.
function planAreaDeployment(input) {
  const start = new Map(listLeaves(input.root).map((unit) => [unit.id, unit.cell]));
  const tried = [];
  let plan = deployOnce(input);
  let repeated = -1;
  while (repeated < 0 && tried.length < SETTLE_STEPS) {
    tried.push({ plan, signature: signatureOf(plan) });
    plan = deployOnce({ ...input, root: moveTo(input.root, new Map(plan.posts.map((post) => [post.unitId, post.cell]))) });
    const signature = signatureOf(plan);
    repeated = tried.findIndex((entry) => entry.signature === signature);
  }
  if (repeated >= 0) ({ plan } = tried.slice(repeated).reduce((best, entry) => (entry.signature < best.signature ? entry : best)));
  plan.posts.forEach((post) => { post.isStaying = start.get(post.unitId) === post.cell; });
  return plan;
}

export { STAY_KM, planAreaDeployment };

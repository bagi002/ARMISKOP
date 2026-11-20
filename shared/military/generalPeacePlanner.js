import { neighborIndex } from '../map/hexGrid.js';
import { distanceKm, holderOf, nearestBy } from './generalGeometry.js';
import { blocStrength } from './generalNeighborThreat.js';

// Mirnodopski raspored (REQ-SW-469, REQ-SW-530, REQ-SW-531): bez neprijatelja general siri
// slobodne kopnene blokove po svojim gradovima. Formacija (brigada/holding) ide cijela u jedan
// grad — teritorijalna odrednica — a ne rastavlja se po drzavi.
const CITY_BASE_WEIGHT = 40;
const BORDER_CITY_KM = 80;
const BORDER_WEIGHT_FACTOR = 3;
const STICKY_KM = 40;

function listOf(map, stateId) {
  return (map?.[String(stateId)] ?? []).map(Number);
}

function friendlyStates(world) {
  return new Set([...world.ownStates, ...listOf(world.relations?.allies, world.stateId)]);
}

// Svoje celije uz granicu, po stranom susjedu (bez saveznika i drzava iz iste konfederacije).
function borderCellsByNeighbor(world, friendly) {
  const byNeighbor = new Map();
  for (const [cell, holder] of world.holderByCell) {
    if (!world.ownStates.has(Number(holder))) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(world.grid, Number(cell), direction);
      const other = next >= 0 ? holderOf(world, next) : null;
      if (other === null || friendly.has(other)) continue;
      if (!byNeighbor.has(other)) byNeighbor.set(other, new Set());
      byNeighbor.get(other).add(Number(cell));
    }
  }
  return byNeighbor;
}

function neighborStrength(world, neighborId) {
  return blocStrength(world, neighborId);
}

function ownCities(world) {
  return world.cities.filter((city) => world.ownStates.has(holderOf(world, city.cell)));
}

function buildCityPosts(world) {
  const friendly = friendlyStates(world);
  const byNeighbor = borderCellsByNeighbor(world, friendly);
  const borderList = [...byNeighbor.entries()].map(([neighborId, cells]) => ({
    neighborId, cells: [...cells], strength: neighborStrength(world, neighborId)
  }));
  return ownCities(world).map((city) => {
    let borderBonus = 0;
    let nearestNeighbor = null;
    let nearestKm = Infinity;
    for (const border of borderList) {
      const km = border.cells.reduce((best, cell) => Math.min(best, distanceKm(world, city.cell, cell)), Infinity);
      if (km < nearestKm) {
        nearestKm = km;
        nearestNeighbor = border.neighborId;
      }
      if (km <= BORDER_CITY_KM) {
        borderBonus += (CITY_BASE_WEIGHT + border.strength) * BORDER_WEIGHT_FACTOR;
      }
    }
    const neighborName = nearestNeighbor === null ? null : (world.stateNames?.[nearestNeighbor] ?? `drzava #${nearestNeighbor}`);
    const label = neighborName && nearestKm <= BORDER_CITY_KM
      ? `${city.name} (granica sa ${neighborName})`
      : city.name;
    return {
      cityId: city.id,
      center: city.cell,
      label,
      weight: CITY_BASE_WEIGHT + borderBonus,
      count: 0
    };
  }).sort((left, right) => right.weight - left.weight || left.cityId - right.cityId);
}

// Ljepljivo samo uz naredjenje generala (inace bi gomila u prijestolnici ostala zauvijek).
function currentPostOf(world, block, posts) {
  const unit = world.armyUnits.find((entry) => entry.id === block.unitIds[0]);
  const order = unit?.order;
  if (order?.issuedBy !== 'general') return null;
  const byCity = Number.isInteger(order.target?.cityId)
    ? posts.find((post) => post.cityId === Number(order.target.cityId))
    : null;
  if (byCity) return byCity;
  if (!Number.isInteger(order.target?.cell)) return null;
  const found = nearestBy(world, order.target.cell, posts, (post) => post.center);
  return found && distanceKm(world, order.target.cell, found.item.center) <= STICKY_KM ? found.item : null;
}

function takeNearest(world, pool, cell) {
  const found = nearestBy(world, cell, pool);
  pool.splice(pool.indexOf(found.item), 1);
  return found.item;
}

function blockSize(block) {
  return Math.max(1, block.unitIds?.length ?? 1);
}

// Vraca [{ block, sector }]: sektor je grad. Holding/brigada ostaje jedan blok (ista geografija).
function planPeaceDeployment(world, pool) {
  const ground = pool.filter((block) => block.kind === 'ground');
  const posts = buildCityPosts(world);
  if (!posts.length || !ground.length) return { assignments: [], sectors: posts };
  const assignments = [];
  const give = (post, block) => {
    assignments.push({ block, sector: post });
    post.count += blockSize(block);
  };
  // Ljepljivo samo na granicnim gradovima — inace se snaga zaglavi u unutrasnjosti (REQ-SW-560).
  const hasBorderPost = posts.some((post) => post.weight > CITY_BASE_WEIGHT);
  [...ground].forEach((block) => {
    const post = currentPostOf(world, block, posts);
    if (!post) return;
    if (hasBorderPost && post.weight <= CITY_BASE_WEIGHT) return;
    ground.splice(ground.indexOf(block), 1);
    give(post, block);
  });
  [...posts].sort((left, right) => left.count - right.count || right.weight - left.weight || left.cityId - right.cityId)
    .forEach((post) => {
      if (post.count > 0 || !ground.length) return;
      give(post, takeNearest(world, ground, post.center));
    });
  [...ground].sort((left, right) => right.strength - left.strength || left.id - right.id).forEach((block) => {
    const post = [...posts].sort((left, right) => left.count - right.count
      || right.weight - left.weight
      || left.cityId - right.cityId)[0];
    give(post, block);
  });
  return { assignments, sectors: posts };
}

export { borderCellsByNeighbor, friendlyStates, planPeaceDeployment };

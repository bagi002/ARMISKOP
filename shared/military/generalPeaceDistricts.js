import { neighborIndex } from '../map/hexGrid.js';
import { distanceKm, holderOf } from './generalGeometry.js';
import { buildCityPosts } from './generalPeacePosts.js';
import { isAirDefenseUnit } from './generalPeaceAirDefense.js';

// Vojni okruzi u miru (REQ-SW-812, Issue #236/#242). Teritorija se dijeli na okruge, otprilike jedan na
// UNITS_PER_DISTRICT kopnenih jedinica (jedna brigada). Sjediste prvog okruga je bazni grad (prijestonica),
// ostala sjedista se biraju najdalje od vec izabranih, pa se Lloydovim koracima pomjeraju u sredinu okruga.
// Isti okruzi vaze za raspored garnizona (generalPeacePlanner) i za grupisanje (generalHierarchyPlanner).
const UNITS_PER_DISTRICT = 3;
const LLOYD_ROUNDS = 4;

// Gradovi na odvojenim podrucjima imaju svoj raspored. Koristi isti pristup celijama kao naredjenja.
function reachableComponents(world, posts) {
  const isAllowed = world.isAllowed ?? ((cell) => world.ownStates.has(holderOf(world, cell)));
  const componentByCell = new Map();
  for (const { center } of posts) {
    if (componentByCell.has(center) || !isAllowed(center)) continue;
    const queue = [center];
    componentByCell.set(center, center);
    for (let index = 0; index < queue.length; index += 1) {
      for (let direction = 0; direction < 6; direction += 1) {
        const cell = neighborIndex(world.grid, queue[index], direction);
        if (cell < 0 || componentByCell.has(cell) || !world.holderByCell.has(cell) || !isAllowed(cell)) continue;
        componentByCell.set(cell, center);
        queue.push(cell);
      }
    }
  }
  return componentByCell;
}

function sumDistance(world, post, posts) {
  return posts.reduce((sum, other) => sum + distanceKm(world, post.center, other.center), 0);
}

function centralPost(world, posts) {
  return [...posts].sort((left, right) => sumDistance(world, left, posts) - sumDistance(world, right, posts)
    || left.cityId - right.cityId)[0];
}

// Prvi garnizon podrucja je bazni grad vojske (Issue #232); geometrijski centar samo bez njega.
function firstPost(world, posts) {
  return posts.find((post) => post.center === world.baseCell) ?? centralPost(world, posts);
}

// Kopnene jedinice na mapi (aktivne i rezervni sastav); broj odredjuje broj okruga.
// PVO (vid RV i PVO) ima svoj raspored po cijeloj zemlji i ne broji se u okruge (REQ-SW-817).
function isPeaceGroundUnit(unit, world = null) {
  return !unit.baseBound && unit.cell !== null && unit.cell !== undefined && unit.zone !== 'reserve'
    && !(world && isAirDefenseUnit(world, unit));
}

function districtCount(unitCount, postCount) {
  return Math.max(1, Math.min(postCount, Math.floor(unitCount / UNITS_PER_DISTRICT)));
}

function nearestIndex(world, centers, cell) {
  let best = 0;
  centers.forEach((center, index) => {
    if (distanceKm(world, cell, center.center) < distanceKm(world, cell, centers[best].center)) best = index;
  });
  return best;
}

function seedCenters(world, posts, count) {
  const centers = [firstPost(world, posts)];
  while (centers.length < count) {
    const gap = (post) => Math.min(...centers.map((center) => distanceKm(world, post.center, center.center)));
    centers.push(posts.filter((post) => !centers.includes(post))
      .sort((left, right) => gap(right) - gap(left) || left.cityId - right.cityId)[0]);
  }
  return centers;
}

function groupPosts(world, posts, centers) {
  const groups = centers.map(() => []);
  posts.forEach((post) => groups[nearestIndex(world, centers, post.center)].push(post));
  return groups;
}

// Okruzi jednog podrucja; sjediste prvog okruga ostaje bazni grad (ako je na podrucju).
function buildDistricts(world, posts, count) {
  let centers = seedCenters(world, posts, count);
  const pinned = centers[0].center === world.baseCell;
  for (let round = 0; round < LLOYD_ROUNDS; round += 1) {
    const groups = groupPosts(world, posts, centers);
    const next = groups.map((members, index) => (index === 0 && pinned) || !members.length ? centers[index] : centralPost(world, members));
    if (next.every((center, index) => center === centers[index])) break;
    centers = next;
  }
  return groupPosts(world, posts, centers).map((members, index) => ({ index, hq: centers[index], posts: members }));
}

// Model okruga za cijelu vojsku: po podrucju (komponenti) lista okruga; districtKey(cell) za grupisanje.
function resolvePeaceDistricts(world, goals = world.goals ?? [], posts = buildCityPosts(world, goals)) {
  const components = reachableComponents(world, posts);
  const byComponent = new Map();
  const unitCount = new Map();
  const units = world.armyUnits.filter((unit) => isPeaceGroundUnit(unit, world));
  for (const component of new Set(posts.map(({ center }) => components.get(center)))) {
    if (component === undefined) continue;
    const componentPosts = posts.filter(({ center }) => components.get(center) === component);
    const count = units.filter((unit) => components.get(Number(unit.cell)) === component).length;
    unitCount.set(component, count);
    byComponent.set(component, buildDistricts(world, componentPosts, districtCount(count, componentPosts.length)));
  }
  const districtOf = (cell) => {
    const districts = byComponent.get(components.get(Number(cell)));
    return districts ? districts[nearestIndex(world, districts.map(({ hq }) => hq), Number(cell))] : null;
  };
  const districtKey = (cell) => {
    const district = districtOf(cell);
    return district ? `${components.get(Number(cell))}:${district.index}` : null;
  };
  return { posts, components, byComponent, unitCount, districtOf, districtKey };
}

export {
  UNITS_PER_DISTRICT, buildDistricts, centralPost, districtCount, firstPost, isPeaceGroundUnit, reachableComponents,
  resolvePeaceDistricts
};

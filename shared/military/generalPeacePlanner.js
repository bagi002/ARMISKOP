import { neighborIndex } from '../map/hexGrid.js';
import { distanceKm, holderOf, nearestBy } from './generalGeometry.js';
import { buildCityPosts } from './generalPeacePosts.js';

export { borderCellsByNeighbor, friendlyStates } from './generalPeacePosts.js';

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

function centralPost(world, posts) {
  const ranked = posts.map((post) => ({
    post,
    distance: posts.reduce((sum, other) => sum + distanceKm(world, post.center, other.center), 0)
  }));
  return ranked.sort((left, right) => left.distance - right.distance || left.post.cityId - right.post.cityId)[0].post;
}

// Prvi garnizon podrucja je bazni grad vojske (prijestonica), gdje jedinice i nastaju (Issue #232);
// geometrijski centar samo za podrucje bez baznog grada. Inace bi jedina brigada isla u mali centralni grad.
function firstPost(world, posts) {
  return posts.find((post) => post.center === world.baseCell) ?? centralPost(world, posts);
}

function allocateQuotas(world, posts, total) {
  const covered = [];
  const nearest = new Map(posts.map((post) => [post, Infinity]));
  while (covered.length < total && covered.length < posts.length) {
    const post = covered.length ? posts.filter((candidate) => !candidate.quota)
      .sort((left, right) => nearest.get(right) * (right.weight > 1 ? 1.2 : 1)
        - nearest.get(left) * (left.weight > 1 ? 1.2 : 1) || left.cityId - right.cityId)[0]
      : firstPost(world, posts);
    post.quota = 1;
    covered.push(post);
    for (const candidate of posts) {
      nearest.set(candidate, Math.min(nearest.get(candidate), distanceKm(world, candidate.center, post.center)));
    }
  }
  for (let index = covered.length; index < total; index += 1) {
    // Prvo popuni teritoriju. Tek onda rasporedi visak prema opterecenju i opravdanom prioritetu granice.
    const post = [...posts].sort((left, right) => left.quota / left.weight - right.quota / right.weight
      || right.weight - left.weight || left.cityId - right.cityId)[0];
    post.quota += 1;
  }
}

function assignGarrisons(world, posts, blocks, units) {
  const pending = [...blocks];
  const result = [];
  const give = (sector, block) => {
    sector.count += block.unitIds.length;
    sector.quota -= 1;
    result.push({ block, sector });
  };
  for (const block of blocks) {
    const order = units.get(block.unitIds[0])?.order;
    if (order?.issuedBy !== 'general' || order.type !== 'garrison') continue;
    const post = posts.find((entry) => entry.cityId === Number(order.target?.cityId));
    if (!post?.quota) continue;
    pending.splice(pending.indexOf(block), 1);
    give(post, block);
  }
  for (const post of posts) {
    while (post.quota > 0) {
      const { item: block } = nearestBy(world, post.center, pending);
      pending.splice(pending.indexOf(block), 1);
      give(post, block);
    }
  }
  return result;
}

function planPeaceDeployment(world, pool, goals = []) {
  const sectors = buildCityPosts(world, goals);
  const ground = pool.filter((block) => block.kind === 'ground');
  if (!sectors.length || !ground.length) return { assignments: [], sectors, unassigned: ground.length };
  const components = reachableComponents(world, sectors);
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const assignments = [];
  for (const component of new Set(sectors.map(({ center }) => components.get(center)))) {
    if (component === undefined) continue;
    const posts = sectors.filter(({ center }) => components.get(center) === component);
    const blocks = ground.filter(({ cell }) => components.get(cell) === component);
    if (!blocks.length) continue;
    allocateQuotas(world, posts, blocks.length);
    assignments.push(...assignGarrisons(world, posts, blocks, units));
  }
  return { assignments, sectors, unassigned: ground.length - assignments.length };
}

export { planPeaceDeployment };

import { distanceKm, nearestBy } from './generalGeometry.js';
import { firstPost } from './generalPeaceDistricts.js';
import { buildGroundFormationTree, leafFormationId } from './generalFormationTree.js';
import { listOwnCells, partitionMembers, sectorCities } from './generalFormationSectors.js';

// Garnizoni unutar teritorijalnog sektora formacije (Issue #690). Okrug bira kraj brigade
// (REQ-SW-812/898); unutar okruga brigade dijele povezane sektore, pa zona nije rascjepkana.

function allocateSectorQuotas(world, posts, total, first) {
  if (!posts.length || total <= 0) return;
  const covered = [];
  const nearest = new Map(posts.map((post) => [post, Infinity]));
  const start = first && posts.includes(first) ? first : firstPost(world, posts);
  while (covered.length < total && covered.length < posts.length) {
    const post = covered.length
      ? posts.filter((candidate) => !candidate.quota)
        .sort((left, right) => nearest.get(right) - nearest.get(left) || left.cityId - right.cityId)[0]
      : start;
    post.quota = 1;
    covered.push(post);
    posts.forEach((candidate) => {
      nearest.set(candidate, Math.min(nearest.get(candidate), distanceKm(world, candidate.center, post.center)));
    });
  }
  for (let index = covered.length; index < total; index += 1) {
    const post = [...posts].sort((left, right) => left.quota / left.weight - right.quota / right.weight
      || right.weight - left.weight || left.cityId - right.cityId)[0];
    post.quota += 1;
  }
}

function assignSectorGarrisons(world, posts, blocks, units) {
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
    if (!(post?.quota > 0)) continue;
    pending.splice(pending.indexOf(block), 1);
    give(post, block);
  }
  for (const post of posts) {
    while (post.quota > 0 && pending.length) {
      const found = nearestBy(world, post.center, pending);
      if (!found) break;
      pending.splice(pending.indexOf(found.item), 1);
      give(post, found.item);
    }
  }
  return result;
}

function postsForSector(posts, cells) {
  const own = sectorCities(posts, cells);
  const chosen = own.length ? own : posts.slice(0, 1);
  chosen.forEach((post) => { post.quota = 0; post.count = 0; });
  return chosen;
}

function groupByLeaf(world, blocks) {
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const formed = new Map();
  const loose = [];
  blocks.forEach((block) => {
    const unit = units.get(block.unitIds[0]);
    const leafId = unit ? leafFormationId(world, unit) : null;
    if (leafId === null) loose.push(block);
    else formed.set(leafId, [...(formed.get(leafId) ?? []), block]);
  });
  return { formed, loose };
}

function districtTerritory(world, model, component, district) {
  return listOwnCells(world).filter((cell) => model.components.get(cell) === component
    && model.districtOf(cell)?.index === district.index);
}

function sectorsInDistrict(world, territory, leafIds) {
  const tree = buildGroundFormationTree(world);
  const members = leafIds.map((id) => tree.nodes.get(id)).filter((node) => node?.units.length);
  if (members.length <= 1) return new Map(members.map((node) => [node.id, territory]));
  return partitionMembers(world, territory, members);
}

// blocks: jedinice vec dodijeljene ovom okrugu. Bez brigade vraca loose = blocks.
function planDistrictFormationGarrisons(world, model, component, district, blocks, occupants, units) {
  const { formed, loose } = groupByLeaf(world, blocks);
  if (!formed.size) return { assignments: [], loose: blocks, remainingPosts: district.posts, formations: 0 };
  const territory = districtTerritory(world, model, component, district);
  const sectors = sectorsInDistrict(world, territory.length ? territory : listOwnCells(world), [...formed.keys()]);
  const assignments = [];
  const used = new Set();
  formed.forEach((brigadeBlocks, leafId) => {
    const leafPosts = postsForSector(district.posts, sectors.get(leafId) ?? territory);
    if (!leafPosts.length) return;
    const seated = occupants.filter(({ post }) => leafPosts.some((entry) => entry.cityId === post.cityId));
    allocateSectorQuotas(world, leafPosts, brigadeBlocks.length + seated.length, district.hq);
    seated.forEach(({ post }) => {
      const match = leafPosts.find((entry) => entry.cityId === post.cityId);
      if (match?.quota > 0) { match.quota -= 1; match.count += 1; }
    });
    assignSectorGarrisons(world, leafPosts, brigadeBlocks, units).forEach((entry) => {
      used.add(entry.sector.cityId);
      assignments.push(entry);
    });
  });
  return {
    assignments, loose, formations: formed.size,
    remainingPosts: district.posts.filter((post) => !used.has(post.cityId))
  };
}

export { planDistrictFormationGarrisons };

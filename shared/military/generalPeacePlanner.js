import { distanceKm, nearestBy } from './generalGeometry.js';
import { assignUnitsToDistricts } from './generalPeaceDistrictAssign.js';
import { firstPost, resolvePeaceDistricts } from './generalPeaceDistricts.js';
import { buildCityPosts } from './generalPeacePosts.js';
import { isAirDefenseUnit, planAirDefenseDeployment, splitAirDefenseBlocks } from './generalPeaceAirDefense.js';
import { applyMemberUnrest } from './generalMemberUnrest.js';
import { planDistrictFormationGarrisons } from './generalFormationGarrison.js';

export { borderCellsByNeighbor, friendlyStates } from './generalPeacePosts.js';

// first: sjediste okruga (REQ-SW-812); bez okruga bazni grad ili centar podrucja.
function allocateQuotas(world, posts, total, first = firstPost(world, posts)) {
  const covered = [];
  const nearest = new Map(posts.map((post) => [post, Infinity]));
  while (covered.length < total && covered.length < posts.length) {
    const post = covered.length ? posts.filter((candidate) => !candidate.quota)
      .sort((left, right) => nearest.get(right) * (right.weight > 1 ? 1.2 : 1)
        - nearest.get(left) * (left.weight > 1 ? 1.2 : 1) || left.cityId - right.cityId)[0]
      : first;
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
    if (!(post?.quota > 0)) continue;
    pending.splice(pending.indexOf(block), 1);
    give(post, block);
  }
  for (const post of posts) {
    while (post.quota > 0 && pending.length) {
      const { item: block } = nearestBy(world, post.center, pending);
      pending.splice(pending.indexOf(block), 1);
      give(post, block);
    }
  }
  return result;
}

// Posada koju general ne pomjera (ulazak/izlazak iz rezervnog sastava, rucno naredjenje, bitka), a drzi grad:
// zauzima mjesto u tom gradu, pa general ne salje jos jednu jedinicu tamo (Issue #232: Szombathely).
function fixedOccupants(world, pool, posts) {
  const planned = new Set(pool.flatMap((block) => block.unitIds));
  const postOf = (unit) => posts.find(({ cityId }) => cityId === Number(unit.order?.target?.cityId))
    ?? posts.find(({ center }) => center === Number(unit.cell));
  return world.armyUnits
    .filter((unit) => !planned.has(unit.id) && !unit.baseBound && unit.cell !== null && unit.zone !== 'reserve'
      && !isAirDefenseUnit(world, unit))
    .map((unit) => ({ unit, post: postOf(unit) }))
    .filter(({ post }) => post);
}

function seatOccupants(occupants, posts) {
  for (const { post } of occupants) {
    if (!posts.includes(post) || post.quota <= 0) continue;
    post.quota -= 1;
    post.count += 1;
    post.fixed = (post.fixed ?? 0) + 1;
  }
}

function assignDistrict(world, model, component, district, blocks, occupants, units) {
  const formed = planDistrictFormationGarrisons(world, model, component, district, blocks, occupants, units);
  const assignments = [...formed.assignments];
  const restBlocks = formed.formations ? formed.loose : blocks;
  const restPosts = formed.formations ? formed.remainingPosts : district.posts;
  const own = occupants.filter(({ post }) => restPosts.includes(post));
  if (restBlocks.length && restPosts.length) {
    allocateQuotas(world, restPosts, restBlocks.length + own.length, district.hq);
    seatOccupants(own, restPosts);
    assignments.push(...assignGarrisons(world, restPosts, restBlocks, units));
  }
  return { assignments, formations: formed.formations };
}

// KoV po vojnim okruzima; PVO (vid RV i PVO) nezavisno po cijeloj zemlji (REQ-SW-817).
function planPeaceDeployment(world, pool, goals = []) {
  const sectors = buildCityPosts(world, goals);
  // KF: gradovi nemirnih republika teze vise, lojalnih manje (Issue #339, REQ-SW-865).
  const unrest = applyMemberUnrest(world, sectors);
  const { ground, airDefense: pvoBlocks } = splitAirDefenseBlocks(world, pool.filter((block) => block.kind === 'ground'));
  const airDefense = planAirDefenseDeployment(world, buildCityPosts(world, goals), pvoBlocks);
  if (!sectors.length || !ground.length) {
    return { assignments: airDefense.assignments, sectors, airDefense, unrest, unassigned: ground.length + airDefense.unassigned };
  }
  const model = resolvePeaceDistricts(world, goals, sectors);
  const { components } = model;
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const assignments = [];
  const districts = [];
  const occupants = fixedOccupants(world, pool, sectors);
  const rebalance = [];
  let formationSectors = 0;
  for (const [component, componentDistricts] of model.byComponent) {
    const posts = sectors.filter(({ center }) => components.get(center) === component);
    const blocks = ground.filter(({ cell }) => components.get(Number(cell)) === component);
    if (!blocks.length) continue;
    const seated = occupants.filter(({ post }) => posts.includes(post));
    const split = assignUnitsToDistricts(world, model, component, blocks, seated, rebalance);
    componentDistricts.forEach((district, index) => {
      const own = seated.filter(({ post }) => district.posts.includes(post));
      districts.push({ ...district, units: split[index].length + own.length });
      if (!split[index].length) return;
      const planned = assignDistrict(world, model, component, district, split[index], own, units);
      formationSectors += planned.formations;
      assignments.push(...planned.assignments);
    });
  }
  const unassigned = ground.length - assignments.length + airDefense.unassigned;
  return {
    assignments: [...assignments, ...airDefense.assignments], sectors, districts, airDefense, unrest, unassigned, rebalance,
    formationSectors
  };
}

export { planPeaceDeployment };

import { distanceKm, holderOf, nearestBy } from './generalGeometry.js';
import { borderCellsByNeighbor, friendlyStates } from './generalPeacePlanner.js';

// Raspored avijacije (REQ-SW-394, REQ-SW-535): u miru siri po gradovima/bazama; u ratu drzi
// pokrivenost sektora (rebase u najblizi grad/bazu). Avijacija i helikopteri su baseBound.
const CITY_BASE_WEIGHT = 40;
const BORDER_CITY_KM = 80;
const ARRIVED_KM = 15;
const STICKY_KM = 40;

function ownCities(world) {
  return world.cities.filter((city) => world.ownStates.has(holderOf(world, city.cell)));
}

function ownAirBases(world) {
  return (world.airBases ?? []).filter((base) => world.ownStates.has(holderOf(world, base.cell)));
}

// byNeighbor: granicne celije po susjedu, izracunate jednom za sva mjesta (REQ-SW-793).
function borderBonusForCell(world, byNeighbor, cell) {
  let bonus = 0;
  for (const cells of byNeighbor.values()) {
    const km = [...cells].reduce((best, border) => Math.min(best, distanceKm(world, cell, border)), Infinity);
    if (km <= BORDER_CITY_KM) bonus += CITY_BASE_WEIGHT;
  }
  return bonus;
}

// Gradovi i vazduhoplovne baze kao mjesta rebase-a.
function buildAirPosts(world) {
  const byNeighbor = borderCellsByNeighbor(world, friendlyStates(world));
  const cities = ownCities(world).map((city) => ({
    key: `city:${city.id}`,
    cell: city.cell,
    label: city.name,
    payload: { targetCityId: city.id },
    weight: CITY_BASE_WEIGHT + borderBonusForCell(world, byNeighbor, city.cell),
    count: 0
  }));
  const bases = ownAirBases(world).map((base) => ({
    key: `base:${base.id}`,
    cell: base.cell,
    label: `baza #${base.id}`,
    payload: { targetBaseId: base.id },
    weight: CITY_BASE_WEIGHT + borderBonusForCell(world, byNeighbor, base.cell),
    count: 0
  }));
  return [...cities, ...bases].sort((left, right) => right.weight - left.weight || left.key.localeCompare(right.key));
}

function currentAirPost(world, block, posts) {
  const unit = world.armyUnits.find((entry) => entry.id === block.unitIds[0]);
  const order = unit?.order;
  if (order?.issuedBy !== 'general' || order.type !== 'rebase') return null;
  if (Number.isInteger(order.target?.cityId)) {
    return posts.find((post) => post.payload.targetCityId === Number(order.target.cityId)) ?? null;
  }
  if (Number.isInteger(order.target?.baseId)) {
    return posts.find((post) => post.payload.targetBaseId === Number(order.target.baseId)) ?? null;
  }
  if (!Number.isInteger(order.target?.cell)) return null;
  const found = nearestBy(world, order.target.cell, posts, (post) => post.cell);
  return found && distanceKm(world, order.target.cell, found.item.cell) <= STICKY_KM ? found.item : null;
}

function rebaseAction(block, post, reason) {
  return {
    groupId: block.id,
    unitIds: block.unitIds,
    payload: { type: 'rebase', ...post.payload },
    reason
  };
}

function takeNearestAir(world, pool, cell) {
  const found = nearestBy(world, cell, pool);
  pool.splice(pool.indexOf(found.item), 1);
  return found.item;
}

// U miru: jedna eskadrila po postu gdje moze, ostatak na teze (granicne) postove.
function planPeaceAirDeployment(world, airBlocks) {
  const air = airBlocks.filter((block) => block.kind === 'air');
  const posts = buildAirPosts(world);
  if (!posts.length || !air.length) return { actions: [], notes: air.length ? ['Mir: nema grada/baze za avijaciju.'] : [] };
  const pool = [...air];
  const assignments = [];
  const give = (post, block) => {
    assignments.push({ block, post });
    post.count += 1;
  };
  [...pool].forEach((block) => {
    const post = currentAirPost(world, block, posts);
    if (!post) return;
    pool.splice(pool.indexOf(block), 1);
    give(post, block);
  });
  [...posts].sort((left, right) => left.count - right.count || right.weight - left.weight || left.key.localeCompare(right.key))
    .forEach((post) => {
      if (post.count > 0 || !pool.length) return;
      give(post, takeNearestAir(world, pool, post.cell));
    });
  [...pool].sort((left, right) => right.strength - left.strength || left.id - right.id).forEach((block) => {
    const post = [...posts].sort((left, right) => left.count - right.count
      || right.weight - left.weight
      || left.key.localeCompare(right.key))[0];
    give(post, block);
  });
  const actions = assignments
    .filter(({ block, post }) => distanceKm(world, block.cell, post.cell) > ARRIVED_KM)
    .map(({ block, post }) => {
      const suffix = block.zone === 'formation' ? ' (rezervni sastav)' : '';
      return rebaseAction(block, post, `${post.label}: mirnodopski raspored avijacije${suffix}`);
    });
  const covered = posts.filter((post) => post.count > 0).map((post) => post.label);
  return {
    actions,
    notes: [`Mir: avijacija po gradovima/bazama (${covered.length}/${posts.length}): ${covered.slice(0, 8).join(', ')}${covered.length > 8 ? '…' : ''}; jedinica: ${assignments.length}.`]
  };
}

function coversSector(world, block, sector, radiusKm) {
  return distanceKm(world, block.cell, sector.center) <= radiusKm;
}

function pickNeediestFront(fronts, coverage) {
  return [...fronts].sort((left, right) => (coverage.get(left) - coverage.get(right))
    || right.threat - left.threat
    || left.label.localeCompare(right.label))[0];
}

// U ratu: (1) avijacija van dometa ide ka najslabije pokrivenom sektoru;
// (2) visak sa mirnijih sektora se premjesta ka deficitarnim (REQ-SW-547).
function planWarAirRebase(world, airBlocks, sectors) {
  const air = airBlocks.filter((block) => block.kind === 'air');
  const fronts = (sectors ?? []).filter((sector) => sector.mode !== 'support');
  const posts = buildAirPosts(world);
  const radius = Number(world.rules?.airBaseRadiusKm) || 150;
  if (!air.length || !fronts.length || !posts.length) return { actions: [], notes: [] };
  const coverage = new Map(fronts.map((sector) => [sector, 0]));
  air.forEach((block) => {
    fronts.forEach((sector) => {
      if (coversSector(world, block, sector, radius)) coverage.set(sector, coverage.get(sector) + block.strength);
    });
  });
  const actions = [];
  const rebaseToward = (block, sector, why) => {
    const post = nearestBy(world, sector.center, posts, (entry) => entry.cell)?.item;
    if (!post || distanceKm(world, block.cell, post.cell) <= ARRIVED_KM) return false;
    if (coversSector(world, block, sector, radius)) return false;
    coverage.set(sector, coverage.get(sector) + block.strength);
    actions.push(rebaseAction(block, post, `${why}: ${post.label} → ${sector.label}`));
    return true;
  };

  const free = air.filter((block) => !fronts.some((sector) => coversSector(world, block, sector, radius)));
  free.sort((left, right) => right.strength - left.strength || left.id - right.id).forEach((block) => {
    rebaseToward(block, pickNeediestFront(fronts, coverage), 'Avijacija van dometa');
  });

  // Rebalance: jedinice koje pokrivaju samo sektore sa visokom pokrivenoscu idu ka deficitarnim.
  const under = fronts.filter((sector) => coverage.get(sector) < Math.max(1, sector.threat));
  if (under.length) {
    const surplus = air.filter((block) => {
      if (free.includes(block)) return false;
      const covered = fronts.filter((sector) => coversSector(world, block, sector, radius));
      if (!covered.length) return false;
      return covered.every((sector) => coverage.get(sector) > Math.max(sector.threat, 1) * 1.25);
    });
    surplus.sort((left, right) => right.strength - left.strength || left.id - right.id).forEach((block) => {
      const target = pickNeediestFront(under, coverage);
      if (!target || coverage.get(target) >= Math.max(1, target.threat)) return;
      const moved = rebaseToward(block, target, 'Avijacija sa visak-pokrica');
      if (moved) {
        fronts.forEach((sector) => {
          if (coversSector(world, block, sector, radius) && sector !== target) {
            coverage.set(sector, Math.max(0, coverage.get(sector) - block.strength));
          }
        });
      }
    });
  }

  return {
    actions,
    notes: actions.length ? [`Rat: premjestaj avijacije ka sektorima (${actions.length}).`] : []
  };
}

export { buildAirPosts, planPeaceAirDeployment, planWarAirRebase };

import { createDomainContext, createHexGrid } from './mapEngine.js';

// Etnicki sloj i opstine (REQ-SW-691, REQ-SW-696): unutar svake drzave celije pripadaju
// gradu tezinom po stanovnistvu (veca populacija => veca povrsina); granice ne prelaze
// holdera. Nacionalnost celije = vecinska nacionalnost dodijeljenog grada.

function resolveCityNationalityId(city, stateById) {
  if (city.majorityNationalityId != null) return Number(city.majorityNationalityId);
  const titular = stateById.get(Number(city.stateId))?.nationalityId;
  return titular != null ? Number(titular) : null;
}

function buildCitySeeds(map, cities, states, localByCell, domain) {
  const stateById = new Map(states.map((state) => [Number(state.id), state]));
  const seeds = [];
  for (const city of cities ?? []) {
    const local = localByCell.get(Number(city.cell));
    if (local === undefined) continue;
    const nationalityId = resolveCityNationalityId(city, stateById);
    if (nationalityId == null) continue;
    const population = Math.max(1, Number(city.population) || 1);
    seeds.push({
      cityId: Number(city.id),
      stateId: Number(city.stateId),
      nationalityId,
      population,
      local,
      x: domain.x[local],
      y: domain.y[local]
    });
  }
  return { seeds, stateById };
}

// Tezinski Voronoi: score = dist^2 / population — veci grad „dohvata“ dalje, pa povrsina prati broj stanovnika.
function pickSeedForCell(seedsInState, x, y) {
  let best = null;
  let bestScore = Infinity;
  for (const seed of seedsInState) {
    const dx = x - seed.x;
    const dy = y - seed.y;
    const score = (dx * dx + dy * dy) / seed.population;
    if (score < bestScore) {
      bestScore = score;
      best = seed;
    }
  }
  return best;
}

function buildNationalityAndCityOwners(map, cities, states, holders = null) {
  const grid = createHexGrid(map.cols, map.rows);
  const domain = createDomainContext(grid, map.landCells);
  const localByCell = new Map(map.landCells.map((cell, local) => [Number(cell), local]));
  const cellHolders = holders ?? map.holders;
  const { seeds, stateById } = buildCitySeeds(map, cities, states, localByCell, domain);
  const seedsByState = new Map();
  for (const seed of seeds) {
    const list = seedsByState.get(seed.stateId) ?? [];
    list.push(seed);
    seedsByState.set(seed.stateId, list);
  }

  const nationalityOwners = new Array(map.landCells.length);
  const cityOwners = new Array(map.landCells.length);

  for (let local = 0; local < map.landCells.length; local += 1) {
    const holderId = Number(cellHolders[local]);
    const inState = seedsByState.get(holderId) ?? [];
    const seed = inState.length ? pickSeedForCell(inState, domain.x[local], domain.y[local]) : null;
    if (seed) {
      nationalityOwners[local] = `n${seed.nationalityId}`;
      cityOwners[local] = `c${seed.cityId}`;
      continue;
    }
    const titular = stateById.get(holderId)?.nationalityId;
    nationalityOwners[local] = titular != null ? `n${titular}` : 'n0';
    cityOwners[local] = null;
  }

  return { nationalityOwners, cityOwners };
}

export { buildNationalityAndCityOwners };

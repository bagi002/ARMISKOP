import { UPRISING_NATIONAL_SHARE } from '../economy/exilePolicy.js';
import { resolveFreeBlocks, toUnitBlocks } from './generalBlocks.js';
import { distanceKm, holderOf } from './generalGeometry.js';
import { ARRIVED_KM, moveAction } from './generalSectorAssign.js';

// Gerila vlade u egzilu (REQ-SW-701): izbjegava jedinice drzave jurisdikcije, sklanja se u utociste
// (drzave sa pravom prolaza), a mirne jedinice (pojedinacni bataljoni) se rasporedjuju po gradovima
// ustanka, po jedna u grad, od najveceg ka manjim (REQ-SW-882), da ustanak zatekne vojsku u svakom gradu.
// world.guerrilla = { hostStateId, refugeStates: Set, kinShareByCity: Map(cityId -> udio 0..1) }.
const THREAT_FACTOR = 2;
const SAFE_DISTANCE_CAP_KM = 300;
const REFUGE_BONUS_KM = 60;

function nearestHostKm(world, cell, hostUnits) {
  return hostUnits.reduce((best, unit) => Math.min(best, distanceKm(world, cell, unit.cell)), Infinity);
}

function candidateCities(world) {
  const { hostStateId, refugeStates } = world.guerrilla;
  return world.cities.filter((city) => {
    const holder = holderOf(world, city.cell);
    return holder !== null && world.isAllowed(city.cell) && (holder === hostStateId || refugeStates.has(holder));
  }).map((city) => ({ ...city, isRefuge: refugeStates.has(holderOf(world, city.cell)) }));
}

// Ugrozena jedinica: grad najdalji od jedinica domacina, uz prednost utocistu.
function pickSafeCity(world, cities, hostUnits) {
  let best = null;
  cities.forEach((city) => {
    const score = Math.min(SAFE_DISTANCE_CAP_KM, nearestHostKm(world, city.cell, hostUnits)) + (city.isRefuge ? REFUGE_BONUS_KM : 0);
    if (!best || score > best.score) best = { city, score };
  });
  return best?.city ?? null;
}

// Gradovi u kojima ceka ustanak: neugrozeni gradovi jurisdikcije iznad praga ustanka; bez njih grad sa
// najvecim udjelom nase nacionalnosti (ranije ponasanje).
function gatherCities(world, cities, hostUnits, threatKm) {
  const shareOf = (city) => world.guerrilla.kinShareByCity.get(city.id) ?? 0;
  const safe = cities.filter((city) => !city.isRefuge && nearestHostKm(world, city.cell, hostUnits) >= threatKm);
  const threshold = Number(world.guerrilla.uprisingShare) || UPRISING_NATIONAL_SHARE;
  const rising = safe.filter((city) => shareOf(city) > threshold);
  if (rising.length) return rising;
  const best = Math.max(0, ...safe.map(shareOf));
  return safe.filter((city) => shareOf(city) === best && best > 0);
}

// Jedinica koja vec stoji u gradu ustanka ostaje (prva po gradu); ostale idu u najmanje pokriven grad,
// pa veci, pa blizi.
function planGather(world, blocks, cities) {
  const coverage = new Map(cities.map((city) => [city.id, 0]));
  const movers = [];
  blocks.forEach((block) => {
    const here = cities.find((city) => distanceKm(world, block.cell, city.cell) <= ARRIVED_KM);
    if (here && coverage.get(here.id) === 0) coverage.set(here.id, 1);
    else movers.push(block);
  });
  const actions = [];
  movers.forEach((block) => {
    const target = [...cities].sort((left, right) => coverage.get(left.id) - coverage.get(right.id)
      || right.population - left.population
      || distanceKm(world, block.cell, left.cell) - distanceKm(world, block.cell, right.cell))[0];
    if (!target) return;
    coverage.set(target.id, coverage.get(target.id) + 1);
    if (distanceKm(world, block.cell, target.cell) <= ARRIVED_KM) return;
    actions.push(moveAction(block, target.cell, `Gerila: pokriva grad ${target.name} prije ustanka`));
  });
  const covered = [...coverage.values()].filter((count) => count > 0).length;
  return { actions, note: `Gerila: pokriveno ${covered}/${cities.length} gradova ustanka.` };
}

function planGuerrillaMoves(world, params = {}) {
  const contactKm = Number(world.rules?.contactKm) || 30;
  const threatKm = contactKm * (Number(params.guerrillaThreatFactor) || THREAT_FACTOR);
  const hostUnits = world.units.filter((unit) => unit.stateId === world.guerrilla.hostStateId && unit.cell !== null
    && unit.zone === 'active' && !unit.baseBound);
  const cities = candidateCities(world);
  const actions = [];
  const calm = [];
  let threatened = 0;
  toUnitBlocks(world, resolveFreeBlocks(world)).filter((block) => block.kind === 'ground').forEach((block) => {
    if (nearestHostKm(world, block.cell, hostUnits) >= threatKm) {
      calm.push(block);
      return;
    }
    threatened += 1;
    const target = pickSafeCity(world, cities, hostUnits);
    if (!target || distanceKm(world, block.cell, target.cell) <= ARRIVED_KM) return;
    actions.push(moveAction(block, target.cell, `Gerila: izbjegava vojsku domacina, ide u ${target.name}${target.isRefuge ? ' (utociste)' : ''}`));
  });
  const gather = planGather(world, calm, gatherCities(world, cities, hostUnits, threatKm));
  actions.push(...gather.actions);
  const notes = [`Gerila: ${threatened} ugrozenih jedinica, ${cities.filter((city) => city.isRefuge).length} gradova utocista.`, gather.note];
  return { actions, notes, sectors: [] };
}

export { planGuerrillaMoves };

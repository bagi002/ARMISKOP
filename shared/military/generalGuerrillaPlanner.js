import { resolveFreeBlocks } from './generalBlocks.js';
import { distanceKm, holderOf } from './generalGeometry.js';
import { ARRIVED_KM, moveAction } from './generalSectorAssign.js';

// Gerila vlade u egzilu (REQ-SW-701): izbjegava jedinice drzave jurisdikcije, sklanja se u utociste
// (drzave sa pravom prolaza), a mirna jedinica ceka ustanak u gradu sa najvise nase nacionalnosti.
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

// Mirna jedinica: najblizi grad jurisdikcije sa najvecim udjelom nase nacionalnosti, koji nije pod prijetnjom.
function pickGatherCity(world, cities, block, hostUnits, threatKm) {
  const shareOf = (city) => world.guerrilla.kinShareByCity.get(city.id) ?? 0;
  const safe = cities.filter((city) => !city.isRefuge && nearestHostKm(world, city.cell, hostUnits) >= threatKm);
  return [...safe].sort((left, right) => shareOf(right) - shareOf(left)
    || distanceKm(world, block.cell, left.cell) - distanceKm(world, block.cell, right.cell))[0] ?? null;
}

function planGuerrillaMoves(world, params = {}) {
  const contactKm = Number(world.rules?.contactKm) || 30;
  const threatKm = contactKm * (Number(params.guerrillaThreatFactor) || THREAT_FACTOR);
  const hostUnits = world.units.filter((unit) => unit.stateId === world.guerrilla.hostStateId && unit.cell !== null
    && unit.zone === 'active' && !unit.baseBound);
  const cities = candidateCities(world);
  const actions = [];
  let threatened = 0;
  resolveFreeBlocks(world).filter((block) => block.kind === 'ground').forEach((block) => {
    const isThreatened = nearestHostKm(world, block.cell, hostUnits) < threatKm;
    const target = isThreatened ? pickSafeCity(world, cities, hostUnits) : pickGatherCity(world, cities, block, hostUnits, threatKm);
    if (isThreatened) threatened += 1;
    if (!target || distanceKm(world, block.cell, target.cell) <= ARRIVED_KM) return;
    const reason = isThreatened
      ? `Gerila: izbjegava vojsku domacina, ide u ${target.name}${target.isRefuge ? ' (utociste)' : ''}`
      : `Gerila: ceka ustanak u gradu ${target.name}`;
    actions.push(moveAction(block, target.cell, reason));
  });
  const notes = [`Gerila: ${threatened} ugrozenih jedinica, ${cities.filter((city) => city.isRefuge).length} gradova utocista.`];
  return { actions, notes, sectors: [] };
}

export { planGuerrillaMoves };

import {
  TECHNOLOGY_BRANCHES, TECHNOLOGY_DECAY_RATE, resolveTechnologyLevel, resolveTechnologyThreshold
} from './technologyPolicy.js';

// Prenos tehnologije pri ulasku, izlasku, raspadu i obnovi države (REQ-SW-1680–1684).
// Prenosi se napredak (nivo i pređeni dio puta do sljedećeg), a poeni se računaju iznova po stanovništvu primaoca.

// Napredak kao decimalni nivo: 5,25 je nivo 5 i četvrtina puta do šestog.
function resolveTechnologyProgress(points, population) {
  const level = resolveTechnologyLevel(points, population);
  const floor = resolveTechnologyThreshold(level, population);
  const step = resolveTechnologyThreshold(level + 1, population) - floor;
  return level + Math.min(1 - 1e-6, Math.max(0, ((Number(points) || 0) - floor) / step));
}

function resolvePointsForProgress(progress, population) {
  const safe = Math.max(0, Number(progress) || 0);
  const level = Math.floor(safe + 1e-9);
  const floor = resolveTechnologyThreshold(level, population);
  return floor + Math.max(0, safe - level) * (resolveTechnologyThreshold(level + 1, population) - floor);
}

// Razlika skinuta pri izlasku zastarijeva kao i samo znanje.
function decayDeparturePoints(points, turns) {
  return Math.max(0, Number(points) || 0) * (1 - TECHNOLOGY_DECAY_RATE) ** Math.max(0, Number(turns) || 0);
}

const total = (states, field) => states.reduce((sum, state) => sum + (state[field] ?? 0), 0);
const progressOf = (technology, ownerId, branch, population) => resolveTechnologyProgress(technology.get(ownerId)?.[branch]?.points ?? 0, population);
const entryFor = (progress, population) => {
  const points = resolvePointsForProgress(progress, population);
  return { points, level: resolveTechnologyLevel(points, population) };
};

// states: [{ stateId, previousOwner (null za novu državu), owner, previousPopulation, population, wasStateless, originOwner,
//   returning? }] gdje je returning { grana: poeni } za člana koji se vraća u istu konfederaciju (REQ-SW-1683).
//   previousPopulation i population su stanovnici gradova koje je država držala prije, odnosno drži sada;
//   originOwner je vlasnik tehnologije od kog potiču gradovi obnovljene ili ustaničke države.
// technology: Map(ownerId -> { grana: { points, level } }). Vraća { writes: isti oblik, samo za vlasnike kojima se
// mijenja, departures: [{ stateId, ownerId, branch, points }] } (poeni koje je konfederacija izgubila jer je manja).
function planTechnologyTransfer({ states, technology }) {
  const previousPopulationOf = (ownerId) => total(states.filter((state) => state.previousOwner === ownerId), 'previousPopulation');
  const populationOf = (ownerId) => total(states.filter((state) => state.owner === ownerId), 'population');
  const moved = states.filter((state) => state.previousOwner !== null && state.previousOwner !== state.owner);
  const leavers = moved.filter((state) => state.owner === state.stateId);
  const joiners = moved.filter((state) => state.owner !== state.stateId);
  const writes = new Map();
  const departures = [];
  const write = (ownerId, branch, entry) => {
    if (!writes.has(ownerId)) writes.set(ownerId, {});
    writes.get(ownerId)[branch] = entry;
  };

  // Država preuzima napredak drugog vlasnika; nula se upisuje samo preko njenog zastarjelog zapisa.
  const inherit = (state, sourceId) => TECHNOLOGY_BRANCHES.forEach(({ key }) => {
    const progress = progressOf(technology, sourceId, key, previousPopulationOf(sourceId));
    if (progress > 0 || technology.get(state.stateId)?.[key]) write(state.stateId, key, entryFor(progress, state.population));
  });

  // Izlazak i raspad: bivša članica nosi napredak zajedničke tehnologije.
  leavers.forEach((state) => inherit(state, state.previousOwner));

  // Obnovljena ili ustanička država kreće sa nivoom države od koje se odvojila.
  states.filter((state) => state.owner === state.stateId && state.wasStateless && state.population > 0
    && state.originOwner !== null && state.originOwner !== undefined && state.originOwner !== state.stateId && !leavers.includes(state))
    .forEach((state) => inherit(state, state.originOwner));

  // Vlasnici kojima se promijenio sastav: preostali napredak, a ulazak po grani diže na prosjek po stanovništvu.
  const affected = new Set([...moved.map((state) => state.previousOwner), ...joiners.map((state) => state.owner)]);
  affected.forEach((ownerId) => {
    const population = populationOf(ownerId);
    if (population <= 0 || leavers.some((state) => state.stateId === ownerId)) return;
    const incoming = joiners.filter((state) => state.owner === ownerId);
    const ownWeight = total(states.filter((state) => state.previousOwner === ownerId && state.owner === ownerId), 'previousPopulation');
    const weight = ownWeight + total(incoming, 'previousPopulation');
    const returning = incoming.filter((state) => state.returning);
    const left = leavers.filter((state) => state.previousOwner === ownerId);
    const leftPopulation = total(left, 'previousPopulation');
    TECHNOLOGY_BRANCHES.forEach(({ key }) => {
      const oldPoints = technology.get(ownerId)?.[key]?.points ?? 0;
      let own = progressOf(technology, ownerId, key, previousPopulationOf(ownerId));
      // Povratak: poeni zarađeni dok je bila manja vrijede koliko jesu, pa izlazak i povratak ne daju dobit.
      // Nivo koji konfederacija već ima ne pada.
      if (returning.length > 0) {
        const restored = oldPoints + total(returning.map((state) => ({ points: state.returning[key] ?? 0 })), 'points');
        const reunited = previousPopulationOf(ownerId) + total(returning, 'previousPopulation');
        own = Math.max(Math.floor(own + 1e-9), resolveTechnologyProgress(restored, reunited));
      }
      if (left.length > 0 && leftPopulation > 0 && oldPoints > 0) {
        const remaining = previousPopulationOf(ownerId) - leftPopulation;
        const removed = oldPoints - resolvePointsForProgress(own, Math.max(1, remaining));
        if (removed > 0) {
          left.forEach((state) => departures.push({
            stateId: state.stateId, ownerId, branch: key, points: removed * (state.previousPopulation / leftPopulation)
          }));
        }
      }
      const average = weight > 0 ? incoming.reduce((sum, state) => sum
        + state.previousPopulation * progressOf(technology, state.previousOwner, key, previousPopulationOf(state.previousOwner)),
      ownWeight * own) / weight : own;
      const progress = Math.max(own, average);
      if (progress > 0 || technology.get(ownerId)?.[key]) write(ownerId, key, entryFor(progress, population));
    });
  });

  return { writes, departures };
}

export { decayDeparturePoints, planTechnologyTransfer, resolvePointsForProgress, resolveTechnologyProgress };

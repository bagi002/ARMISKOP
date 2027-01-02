import { planMembershipRepatriation } from '../../../../shared/education/engineerRepatriationPolicy.js';
import { decayDeparturePoints, planTechnologyTransfer } from '../../../../shared/science/index.js';
import { all } from '../../config/database.js';
import { listSimulationEngineers, updateEngineerState } from '../simulationEngineerRepository.js';
import { findSimulationMap } from '../simulationMapRepository.js';
import { loadTechnology, loadTechnologyOwners, saveTechnology } from './technologyRepository.js';
import {
  deleteDepartures, loadDepartures, loadOwnershipSnapshot, saveDeparture, saveOwnershipSnapshot
} from './technologySnapshotRepository.js';

// Jedino mjesto koje primjećuje promjene članstva i obnovu država (REQ-SW-1685), ma kojim putem nastale:
// nezavisnost, mirovni ugovor, raspad, pristupanje, prijem ustaničke države, obnova i osvajanje.

async function loadCurrent(simulationId, knownMap) {
  // Pripojena država (REQ-SW-643) ulazi samo ako je već zapisana: njeni gradovi se broje u stanovništvo prije raspada.
  const states = await all(
    `SELECT id, name FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 0 AND (absorbed_into_state_id IS NULL
       OR id IN (SELECT state_id FROM simulation_technology_members WHERE simulation_id = ?));`,
    [simulationId, simulationId]
  );
  const ownerOf = await loadTechnologyOwners(simulationId);
  const map = knownMap ?? await findSimulationMap(simulationId);
  const officialByCell = new Map((map?.landCells ?? []).map((cell, index) => [Number(cell), map.officials[index]]));
  const rows = await all('SELECT id, state_id, population, map_cell FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  const cities = new Map(rows.map((row) => [Number(row.id), {
    holder: Number(row.state_id),
    official: Number(officialByCell.get(Number(row.map_cell)) ?? row.state_id),
    population: Number(row.population)
  }]));
  return { states, cities, owners: new Map(states.map((state) => [Number(state.id), ownerOf(state.id)])) };
}

function describeStates(previous, current) {
  const populationBy = (cities) => {
    const result = new Map();
    cities.forEach(({ holder, population }) => result.set(holder, (result.get(holder) ?? 0) + population));
    return result;
  };
  // Stanovništvo se uvijek čita sadašnje, a raspored gradova stari: prirodni prirast ne mijenja prenos.
  const before = [...previous.cities].flatMap(([cityId, city]) => {
    const now = current.cities.get(cityId);
    return now ? [{ holder: city.holder, population: now.population }] : [];
  });
  const previousPopulation = populationBy(before);
  const population = populationBy([...current.cities.values()]);
  // Konfederacija sama nema gradove: zemlju ima i vlasnik tehnologije čije članice drže ili zvanično imaju grad.
  const landed = new Set([...previous.cities.values()].flatMap((city) => [city.holder, city.official])
    .flatMap((id) => [id, previous.owners.get(id) ?? id]));

  return [...current.owners].map(([stateId, owner]) => {
    const origins = new Map();
    current.cities.forEach((city, cityId) => {
      const old = city.holder === stateId ? previous.cities.get(cityId) : null;
      if (old) origins.set(old.holder, (origins.get(old.holder) ?? 0) + city.population);
    });
    const origin = [...origins].sort((left, right) => right[1] - left[1] || left[0] - right[0])[0]?.[0];
    return {
      stateId,
      owner,
      previousOwner: previous.owners.get(stateId) ?? null,
      previousPopulation: previousPopulation.get(stateId) ?? 0,
      population: population.get(stateId) ?? 0,
      wasStateless: !landed.has(stateId),
      originOwner: origin === undefined ? null : previous.owners.get(origin) ?? origin
    };
  });
}

// Član koji se vraća u istu konfederaciju donosi nazad ono što je njegov izlazak skinuo.
async function attachReturns(simulationId, states, turnNumber) {
  const departures = await loadDepartures(simulationId);
  return states.map((state) => {
    const entry = state.previousOwner === state.owner ? null : departures.get(`${state.stateId}:${state.owner}`);
    if (!entry) return state;
    const returning = Object.fromEntries(Object.entries(entry)
      .map(([branch, { points, turn }]) => [branch, decayDeparturePoints(points, turnNumber - turn)]));
    return { ...state, returning };
  });
}

async function transferTechnology(simulationId, described, turnNumber) {
  const states = await attachReturns(simulationId, described, turnNumber);
  const { writes, departures } = planTechnologyTransfer({ states, technology: await loadTechnology(simulationId) });
  for (const [ownerId, branches] of writes) {
    for (const [branch, entry] of Object.entries(branches)) await saveTechnology(simulationId, ownerId, branch, entry);
  }
  for (const state of states.filter((entry) => entry.returning)) await deleteDepartures(simulationId, state.stateId, state.owner);
  for (const departure of departures) await saveDeparture(simulationId, departure, turnNumber);
}

async function repatriate(simulationId, previous, current, turnNumber) {
  const moves = planMembershipRepatriation(await listSimulationEngineers(simulationId), {
    previousScopeOf: (stateId) => previous.owners.get(stateId) ?? stateId,
    scopeOf: (stateId) => current.owners.get(stateId) ?? stateId,
    turnNumber,
    names: Object.fromEntries(current.states.map((state) => [Number(state.id), state.name]))
  });
  for (const move of moves) await updateEngineerState(move.engineer);
}

// Promjena koja traži prenos: nekome se promijenio vlasnik tehnologije ili je država bez zemlje dobila grad.
function hasTransfer(states) {
  return states.some((state) => (state.previousOwner !== null && state.previousOwner !== state.owner)
    || (state.wasStateless && state.population > 0));
}

// Idempotentno: bez promjene u članstvu i gradovima ništa ne upisuje.
async function syncTechnologyOwnership(simulationId, map = null) {
  const current = await loadCurrent(simulationId, map);
  const previous = await loadOwnershipSnapshot(simulationId);
  const states = previous.owners.size > 0 ? describeStates(previous, current) : [];
  if (hasTransfer(states)) {
    const [turn] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
    const turnNumber = Number(turn?.turn_number) || 0;
    await transferTechnology(simulationId, states, turnNumber);
    await repatriate(simulationId, previous, current, turnNumber);
  }
  await saveOwnershipSnapshot(simulationId, previous, current);
}

// Promjena članstva: stanje se zapamti prije nje, a prenos se obračuna odmah poslije.
async function withTechnologyTransfer(simulationId, change) {
  await syncTechnologyOwnership(simulationId);
  const result = await change();
  await syncTechnologyOwnership(simulationId);
  return result;
}

export { syncTechnologyOwnership, withTechnologyTransfer };

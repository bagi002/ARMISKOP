import { all } from '../../config/database.js';
import { createNeighborLookup } from '../../../../shared/diplomacy/index.js';
import { collectOwnerNeighbors } from '../../../../shared/map/index.js';
import { createMapDomain } from '../../models/simulationMapModel.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { loadDefenseWorld } from '../../repositories/defense/defenseWorldRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { listActiveTreaties } from '../../repositories/diplomacy/treatyRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { listActiveObligations } from '../../repositories/simulationPeaceObligationRepository.js';
import { listActiveUnMeasures } from '../../repositories/simulationUnMeasureRepository.js';
import { listStateGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { loadStateDebts } from '../stateFinance/stateDebtsLoader.js';

// Stanje drzave za premijera (REQ-SW-411, REQ-SW-412, REQ-SW-418): svijet ministra odbrane + susjedi, odnosi,
// savezi, UN mjere, obaveze i nosilac funkcije premijera.
const RESTRICTING_MEASURES = Object.freeze(['arms_trade_embargo', 'financial_sanctions', 'war_neutrality']);

// Susjedstvo se racuna iz cijele mape, pa ga opcije i drzave jedne faze dijele (REQ-SW-476).
function loadNeighbors(simulationId) {
  return cachedInPhase(`neighbors:${simulationId}`, async () => {
    const map = await findSimulationMap(simulationId);
    return map ? collectOwnerNeighbors(createMapDomain(map), map.holders) : new Map();
  });
}

function relationLookup(rows) {
  const values = new Map();
  rows.forEach((row) => {
    values.set(`${row.stateAId}:${row.stateBId}`, row.value);
    values.set(`${row.stateBId}:${row.stateAId}`, row.value);
  });
  return (left, right) => values.get(`${left}:${right}`) ?? 0;
}

async function countUnMeasures(simulationId, stateId) {
  let count = 0;
  for (const type of RESTRICTING_MEASURES) {
    count += (await listActiveUnMeasures(simulationId, type)).filter((measure) => measure.states.some((entry) => entry.stateId === stateId)).length;
  }
  return count;
}

async function obligationSignature(simulationId, stateId) {
  const debts = await loadStateDebts(simulationId, stateId);
  const active = (list, prefix) => list.filter((entry) => entry.status === 'active').map((entry) => `${prefix}${entry.id}`);
  const tributes = (await listActiveObligations(simulationId, 'income_tribute'))
    .filter((row) => Number(row.first_state_id) === stateId).map((row) => `t${row.id}`);
  return [...active(debts.imf, 'i'), ...active(debts.creditsTaken, 'c'), ...active(debts.reparationsOwed, 'r'), ...tributes].sort().join(',');
}

async function findCapital(simulationId, stateId) {
  const [row] = await all('SELECT id, name, map_cell FROM simulation_cities WHERE simulation_id = ? AND state_id = ? AND is_capital = 1 LIMIT 1;', [simulationId, stateId]);
  return row ? { id: Number(row.id), name: row.name, cell: row.map_cell === null ? null : Number(row.map_cell) } : null;
}

// null za UN ili nepostojecu drzavu.
async function loadPremierWorld(simulationId, stateId) {
  const world = await loadDefenseWorld(simulationId, stateId);
  if (!world) return null;
  const neighbors = await loadNeighbors(simulationId);
  const treaties = await listActiveTreaties(simulationId);
  const capital = await findCapital(simulationId, world.stateId);
  const premier = (await listStateGovernmentPosts(world.stateId)).find((entry) => entry.post === 'premier');
  const occupied = world.cities.filter((city) => world.ownStates.has(city.officialStateId) && city.holderStateId !== null && !world.ownStates.has(city.holderStateId));
  return {
    ...world,
    // Susjed je konfederacija, ne njena članica (REQ-SW-1520); bordersWith je stvarna granica na karti.
    neighborsOf: createNeighborLookup(neighbors, world.confederationOf),
    bordersWith: (id) => [...world.ownStates].some((ownId) => neighbors.get(Number(ownId))?.has(Number(id))),
    relationOf: relationLookup(await listRelationRows(simulationId)),
    treaties,
    allies: new Set(treaties.filter((treaty) => treaty.kind === 'alliance' && (treaty.stateAId === world.stateId || treaty.stateBId === world.stateId))
      .map((treaty) => (treaty.stateAId === world.stateId ? treaty.stateBId : treaty.stateAId))),
    capital,
    occupiedCities: occupied,
    unMeasureCount: await countUnMeasures(simulationId, world.stateId),
    premierEngineerId: premier ? premier.engineer.id : null,
    obligationSignature: await obligationSignature(simulationId, world.stateId)
  };
}

function resolveCapitalHeld(world) {
  if (!world.capital || world.capital.cell === null) return 'bez glavnog grada';
  const holder = world.holderByCell.get(world.capital.cell);
  return holder !== undefined && world.ownStates.has(Number(holder)) ? 'drzi' : `drži ${holder}`;
}

// Potpis stanja za vanredne okidace budzeta (REQ-SW-412).
function buildBudgetSignature(world) {
  return {
    enemies: [...world.enemies].sort((left, right) => left - right).join(','),
    capitalHeld: resolveCapitalHeld(world),
    unMeasures: world.unMeasureCount,
    obligations: world.obligationSignature,
    premierId: world.premierEngineerId ?? 'v.d.',
    armies: world.armies.length
  };
}

export { buildBudgetSignature, loadNeighbors, loadPremierWorld };

import { all } from '../../../config/database.js';
import { resolvePowerOf } from '../../../../../shared/diplomacy/index.js';
import { VALUE_RATES, rivalryOf } from '../../../../../shared/government/offers/index.js';
import { cachedInPhase } from '../../../repositories/cache/phaseCache.js';
import { loadStateStrategy } from '../../../repositories/premier/strategyRepository.js';
import { loadMandateOptionState } from '../../../repositories/government/mandateRepository.js';
import { loadSecessionMilitaryPressure } from '../../confederation/confederationSecessionMilitaryService.js';
import { loadSecessionPreparation } from '../../confederation/secessionPreparationService.js';
import { loadPremierWorld } from '../premierWorldService.js';
import { loadTensionContext } from '../warTensionContext.js';
import { tensionsForTargets } from '../warTensionService.js';

// Izvještaj o susjedima (REQ-SW-1522): ministar spoljnih poslova prije budžeta kaže kako nas svaka susjedna sila vidi.
// Dijelovi napetosti koji zavise od naše snage se izostavljaju: njih ponuda odbrane računa za svaku moguću snagu.
const STRENGTH_PARTS = [/^nadmoć/, /^slabija vojska/, /^kasa Vojska/];
const TREND_TURNS = 4;
const TURNS_PER_YEAR = 4;
const CASUS_TENSION = 15;

// Snaga i prihod svih država u posljednjih pet poteza: Map(država -> { now, before, gdp }).
function loadStrengthTrends(simulationId) {
  return cachedInPhase(`strengthTrends:${simulationId}`, async () => {
    const rows = await all(
      `SELECT state_id, turn_number, army_points, gdp FROM simulation_state_turn_stats WHERE simulation_id = ?
         AND turn_number >= (SELECT MAX(turn_number) FROM simulation_state_turn_stats WHERE simulation_id = ?) - ? ORDER BY turn_number;`,
      [simulationId, simulationId, TREND_TURNS]
    );
    const trends = new Map();
    rows.forEach((row) => {
      const points = Number(row.army_points) || 0;
      const entry = trends.get(Number(row.state_id)) ?? { before: points };
      trends.set(Number(row.state_id), { ...entry, now: points, gdp: Number(row.gdp) || 0 });
    });
    return trends;
  });
}

// Snaga kakva će vjerovatno biti sljedećeg ciklusa: današnja plus jačanje iz proteklog. Dok vojske nema, računa se da
// će je susjed graditi kao i ostali.
function strengthAhead(trend) {
  if (!trend) return 0;
  if (trend.now <= 0) return (trend.gdp * TURNS_PER_YEAR * VALUE_RATES.firstArmyShare) / VALUE_RATES.armyPointPrice;
  return trend.now + Math.max(0, trend.now - trend.before);
}

async function loadBudgetTotals(simulationId) {
  return cachedInPhase(`stateBudgets:${simulationId}`, async () => {
    const rows = await all('SELECT id, starting_budget FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NULL;', [simulationId]);
    return new Map(rows.map((row) => [Number(row.id), Number(row.starting_budget) || 0]));
  });
}

// Kako nas ta sila vidi: napetost prema nama po pravilu kojim ona odlučuje o ratu, bez odnosa snaga.
async function viewFromNeighbor(simulationId, neighborId, ownPowerId, turnNumber) {
  return cachedInPhase(`neighborView:${simulationId}:${neighborId}:${ownPowerId}`, async () => {
    const other = await loadPremierWorld(simulationId, neighborId);
    if (!other) return null;
    const [row] = tensionsForTargets(
      // Odnos snaga se ovdje ne koristi, pa se karta ne pretražuje.
      { ...other, grid: null }, await loadTensionContext(other, turnNumber), (await loadStateStrategy(neighborId)).profile, [ownPowerId]
    );
    const parts = row.tension.parts.filter((part) => !STRENGTH_PARTS.some((rule) => rule.test(part.label)));
    const war = await loadMandateOptionState(neighborId, 'premier.war', 'premier');
    return { parts, baseTension: parts.reduce((sum, part) => sum + part.value, 0), warParams: { minTension: war.params.minTension, chancePercent: war.params.chancePercent } };
  });
}

// Unutrašnji rizik iz izvještaja ministra unutrašnjih poslova: članice koje se žele otcijepiti, ili naša priprema za
// nezavisnost. Ulazi u cilj snage, ne u rizik napada susjeda.
async function loadInternalRivals(world, federal) {
  const pressure = await loadSecessionMilitaryPressure(world.simulationId, world.stateId);
  const rivals = (pressure?.threats ?? []).map((threat) => ({
    id: threat.stateId, name: threat.name, strength: threat.threatPoints, rivalry: Math.min(1, Math.max(0, threat.independenceDesire / 100)), internal: true
  }));
  const preparation = world.enemies.size ? null : await loadSecessionPreparation(world.simulationId, world.stateId);
  if (preparation) {
    const own = world.armyPoints.get(world.stateId) ?? 0;
    rivals.push({
      id: preparation.confederationId, name: world.stateNames.get(preparation.confederationId) ?? 'konfederacija', internal: true,
      strength: Math.max(0, (world.armyPoints.get(preparation.confederationId) ?? 0) - own), rivalry: preparation.level,
      // Savezna vojska je tada suparnik, a ne naša snaga (REQ-SW-1806). Prema stranim susjedima ostaje saveznik.
      excludedAllied: federal
    });
  }
  return rivals;
}

// Susjedne sile i neprijatelji u ratu, bez naše konfederacije i saveznika.
function listNeighborPowers(world) {
  const powerOf = resolvePowerOf(world.confederationOf);
  const ownPower = powerOf(world.stateId);
  const ids = new Set([...world.neighborsOf(world.stateId), ...world.enemies].map(powerOf));
  return { ownPower, ids: [...ids].filter((id) => id !== ownPower && !world.allies.has(id)) };
}

// { neighbors, own, allied, rivals } za ponude odbrane i spoljnih poslova; world iz loadPremierWorld.
async function loadNeighborReport(world, turnNumber) {
  const { ownPower, ids } = listNeighborPowers(world);
  const trends = await loadStrengthTrends(world.simulationId);
  const budgets = await loadBudgetTotals(world.simulationId);
  const neighbors = [];
  for (const id of ids) {
    const view = await viewFromNeighbor(world.simulationId, id, ownPower, turnNumber);
    if (!view) continue;
    const casus = view.parts.find((part) => part.label.startsWith('povod'))?.value ?? 0;
    neighbors.push({
      id, name: world.stateNames.get(id) ?? `Država ${id}`, relation: world.relationOf(world.stateId, id),
      strength: strengthAhead(trends.get(id)), budget: budgets.get(id) ?? 0, baseTension: view.baseTension, warParams: view.warParams,
      stake: Math.min(1, VALUE_RATES.defeatLoss + VALUE_RATES.claimLoss * (casus / CASUS_TENSION)),
      pact: view.parts.some((part) => part.label.startsWith('pakt')), enemy: world.enemies.has(id)
    });
  }
  const own = world.armyPoints.get(world.stateId) ?? 0;
  const federal = ownPower === world.stateId ? 0 : Math.max(0, (world.armyPoints.get(ownPower) ?? 0) - own);
  const allied = [...world.allies].reduce((sum, id) => sum + (world.armyPoints.get(Number(id)) ?? 0), federal);
  return {
    neighbors, own, allied,
    rivals: [
      ...neighbors.map((entry) => ({ id: entry.id, name: entry.name, strength: entry.strength, rivalry: entry.enemy ? 1 : rivalryOf(entry.relation) })),
      ...await loadInternalRivals(world, federal)
    ]
  };
}

// Jeftin snimak opasnosti za vanredni budžet: bez napetosti, samo odnosi i snaga.
function buildThreatSnapshot(world) {
  const { ownPower, ids } = listNeighborPowers(world);
  const points = (id) => world.armyPoints.get(id) ?? 0;
  return {
    own: Math.max(points(world.stateId), points(ownPower)) + [...world.allies].reduce((sum, id) => sum + points(Number(id)), 0),
    neighbors: ids.map((id) => ({ id, strength: points(id), relation: world.relationOf(world.stateId, id), enemy: world.enemies.has(id) }))
  };
}

export { buildThreatSnapshot, loadNeighborReport };

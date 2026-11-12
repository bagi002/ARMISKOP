import { STATE_BUDGET, sumMandatoryByBudget } from '../../../../shared/economy/index.js';
import { clusterSectors, resolveFrontCells, sumStrengthNear } from '../../../../shared/military/generalGeometry.js';
import { computeWarTension } from '../../../../shared/government/index.js';
import { listCasusBelli } from '../../repositories/diplomacy/diplomacyReadRepository.js';
import { listRelationEvents } from '../../repositories/diplomacy/relationRepository.js';
import {
  listActiveWarSides, listMapUnits, listPeaceTerritoryReceivers, listRegularStateIds, loadLatestArmyPoints
} from '../../repositories/premier/premierWarRepository.js';
import { loadCityCompositions } from '../../repositories/simulationCityNationalityRepository.js';
import { listActiveObligations } from '../../repositories/simulationPeaceObligationRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';

// Ratna napetost prema svakoj mogucoj meti (REQ-SW-418); world iz loadPremierWorld.
const CASUS_BELLI_TURNS = 12;
const BORDER_RADIUS_KM = 100;
const POOR_FUNDS_TURNS = 4;
const MINORITY_SHARE = 0.5;

async function loadMilitaryFunds(world) {
  const balances = await loadPotBalances(world.stateId);
  if (!balances) return { balance: 0, mandatory: 0 };
  const simulation = await loadEconomySimulation(world.simulationId);
  const forecast = await loadStateBudgetForecast(simulation, world.stateId, await loadStateTurnIncomes(simulation.id));
  return { balance: balances[STATE_BUDGET.MILITARY], mandatory: sumMandatoryByBudget(forecast.obligationItems)[STATE_BUDGET.MILITARY] };
}

// Svi ucesnici ratova u kojima je drzava (obje strane): nisu mete novog rata.
function warPartnersOf(wars, stateId) {
  const result = new Set();
  wars.filter((war) => war.sides.A.includes(stateId) || war.sides.B.includes(stateId))
    .forEach((war) => [...war.sides.A, ...war.sides.B].forEach((id) => result.add(id)));
  return result;
}

async function loadTensionContext(world, turnNumber) {
  const simulationId = world.simulationId;
  const fromTurn = Math.max(0, turnNumber - CASUS_BELLI_TURNS);
  const wars = await listActiveWarSides(simulationId);
  return {
    turnNumber, wars,
    regular: await listRegularStateIds(simulationId),
    casusBelli: (await listCasusBelli(simulationId, turnNumber, world.stateId)).filter((entry) => entry.holderStateId === world.stateId),
    broken: await listRelationEvents(simulationId, { kinds: ['treaty_broken'], fromTurn, stateId: world.stateId, limit: 100 }),
    compositions: await loadCityCompositions(simulationId),
    peaceReceivers: await listPeaceTerritoryReceivers(simulationId, world.stateId),
    units: await listMapUnits(simulationId),
    armyPoints: await loadLatestArmyPoints(simulationId),
    nonAggression: await listActiveObligations(simulationId, 'non_aggression'),
    funds: await loadMilitaryFunds(world)
  };
}

function listTargets(world, context) {
  const atWar = warPartnersOf(context.wars, world.stateId);
  const candidates = new Set(world.neighborsOf(world.stateId));
  world.allies.forEach((ally) => world.neighborsOf(ally).forEach((id) => candidates.add(id)));
  return [...candidates].filter((id) => context.regular.has(id) && !world.ownStates.has(id) && !world.allies.has(id) && !world.enemies.has(id) && !atWar.has(id));
}

function hasMinority(world, context, targetId) {
  return world.cities.some((city) => {
    if (city.holderStateId !== targetId) return false;
    const composition = context.compositions.get(city.id);
    const total = composition ? [...composition.values()].reduce((sum, value) => sum + value, 0) : 0;
    return total > 0 && (composition.get(world.stateId) ?? 0) / total >= MINORITY_SHARE;
  });
}

function collectCasusBelli(world, context, targetId) {
  const reasons = [];
  if (hasMinority(world, context, targetId)) reasons.push('nasa nacionalnost u njihovom gradu');
  const holdsOurs = world.cities.some((city) => city.officialStateId === world.stateId && city.holderStateId === targetId);
  if (holdsOurs || context.peaceReceivers.has(targetId)) reasons.push('nasa teritorija');
  if (context.wars.some((war) => [...world.allies].some((ally) => (war.sides.A.includes(ally) && war.sides.B.includes(targetId)) || (war.sides.B.includes(ally) && war.sides.A.includes(targetId))))) {
    reasons.push('napali su saveznika');
  }
  if (context.casusBelli.some((entry) => entry.againstStateId === targetId)) reasons.push('odbijen ultimatum');
  if (context.broken.some((event) => event.stateAId === targetId && event.stateBId === world.stateId)) reasons.push('prekrsen sporazum');
  return reasons;
}

function resolveSuperiority(world, context, targetId) {
  const front = world.grid ? resolveFrontCells(world, new Set([world.stateId]), new Set([targetId])) : [];
  if (!front.length) {
    const own = context.armyPoints.get(world.stateId) ?? 0;
    const their = context.armyPoints.get(targetId) ?? 0;
    return their > 0 ? own / their : (own > 0 ? 2 : 1);
  }
  const centers = clusterSectors(world, front).map((sector) => sector.center);
  const near = (stateId) => context.units.filter((unit) => unit.stateId === stateId && centers.some((cell) => sumStrengthNear(world, [unit], cell, BORDER_RADIUS_KM) > 0))
    .reduce((sum, unit) => sum + unit.strength, 0);
  const own = near(world.stateId);
  const their = near(targetId);
  return their > 0 ? own / their : (own > 0 ? 2 : 1);
}

function hasPact(world, context, targetId) {
  const pair = (left, right) => (left === world.stateId && right === targetId) || (left === targetId && right === world.stateId);
  return world.treaties.some((treaty) => treaty.kind === 'non_aggression' && pair(treaty.stateAId, treaty.stateBId))
    || context.nonAggression.some((row) => pair(Number(row.first_state_id), Number(row.second_state_id)));
}

// [{ targetId, targetName, tension: { value, parts } }] za sve moguce mete.
async function computeTargetTensions(world, turnNumber, profile) {
  const context = await loadTensionContext(world, turnNumber);
  const poorFunds = context.funds.balance < POOR_FUNDS_TURNS * context.funds.mandatory;
  return listTargets(world, context).map((targetId) => ({
    targetId,
    targetName: world.stateNames.get(targetId) ?? `Drzava ${targetId}`,
    tension: computeWarTension({
      relation: world.relationOf(world.stateId, targetId),
      casusBelli: collectCasusBelli(world, context, targetId),
      superiority: resolveSuperiority(world, context, targetId),
      militaristic: profile === 'militaristic',
      pact: hasPact(world, context, targetId),
      unRestricted: world.unMeasureCount > 0,
      poorFunds
    })
  })).sort((left, right) => right.tension.value - left.tension.value);
}

export { computeTargetTensions, loadMilitaryFunds };

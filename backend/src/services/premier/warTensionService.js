import { STATE_BUDGET, sumMandatoryByBudget } from '../../../../shared/economy/index.js';
import { clusterSectors, resolveFrontCells, sumStrengthNear } from '../../../../shared/military/generalGeometry.js';
import { computeWarTension } from '../../../../shared/government/index.js';
import { holdsClaimedCity } from '../../../../shared/military/claimGoalPlanner.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { listCasusBelli } from '../../repositories/diplomacy/diplomacyReadRepository.js';
import { listRelationEvents } from '../../repositories/diplomacy/relationRepository.js';
import {
  listActiveWarSides, listMapUnits, listPeaceTerritoryReceivers, listRegularStateIds, loadLatestArmyPoints
} from '../../repositories/premier/premierWarRepository.js';
import { loadCityCompositions } from '../../repositories/simulationCityNationalityRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { listActiveObligations } from '../../repositories/simulationPeaceObligationRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';

// Ratna napetost prema svakoj mogucoj meti (REQ-SW-418); world iz loadPremierWorld. Jedinice, nacionalnosti i poeni
// se u fazi ne mijenjaju i dijele se medju drzavama (REQ-SW-476).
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
    compositions: await cachedInPhase(`compositions:${simulationId}`, () => loadCityCompositions(simulationId)),
    titular: await cachedInPhase(`titular:${simulationId}`, () => loadStateNationalityMap(simulationId)),
    peaceReceivers: await listPeaceTerritoryReceivers(simulationId, world.stateId),
    units: await cachedInPhase(`mapUnits:${simulationId}`, () => listMapUnits(simulationId)),
    armyPoints: await cachedInPhase(`armyPoints:${simulationId}`, () => loadLatestArmyPoints(simulationId)),
    nonAggression: await listActiveObligations(simulationId, 'non_aggression'),
    funds: await loadMilitaryFunds(world),
    // Gradovi iz nacionalnih ciljeva (control_cities / form_state) - teritorijalne pretenzije (REQ-SW-711).
    claimCityIds: (await loadStateGoalBias(simulationId, world.stateId)).captureCityIds
  };
}

function listTargets(world, context) {
  const atWar = warPartnersOf(context.wars, world.stateId);
  const candidates = new Set(world.neighborsOf(world.stateId));
  world.allies.forEach((ally) => world.neighborsOf(ally).forEach((id) => candidates.add(id)));
  return [...candidates].filter((id) => context.regular.has(id) && !world.ownStates.has(id) && !world.allies.has(id) && !world.enemies.has(id) && !atWar.has(id));
}

function hasMinority(world, context, targetId) {
  const nationalityId = context.titular.get(world.stateId);
  // Nasi u drzavi iste titularne nacije nisu manjina, pa ni povod (REQ-SW-641).
  if (nationalityId === undefined || context.titular.get(targetId) === nationalityId) return false;
  return world.cities.some((city) => {
    if (city.holderStateId !== targetId) return false;
    const composition = context.compositions.get(city.id);
    const total = composition ? [...composition.values()].reduce((sum, value) => sum + value, 0) : 0;
    return total > 0 && (composition.get(nationalityId) ?? 0) / total >= MINORITY_SHARE;
  });
}

function collectCasusBelli(world, context, targetId) {
  const reasons = [];
  if (hasMinority(world, context, targetId)) reasons.push('nasa nacionalnost u njihovom gradu');
  const holdsOurs = world.cities.some((city) => city.officialStateId === world.stateId && city.holderStateId === targetId);
  if (holdsOurs || context.peaceReceivers.has(targetId)) reasons.push('nasa teritorija');
  if (holdsClaimedCity(world, context.claimCityIds, targetId)) reasons.push('teritorijalna pretenzija');
  if (context.wars.some((war) => [...world.allies].some((ally) => (war.sides.A.includes(ally) && war.sides.B.includes(targetId)) || (war.sides.B.includes(ally) && war.sides.A.includes(targetId))))) {
    reasons.push('napali su saveznika');
  }
  if (context.casusBelli.some((entry) => entry.againstStateId === targetId)) reasons.push('odbijen ultimatum');
  if (context.broken.some((event) => event.stateAId === targetId && event.stateBId === world.stateId)) reasons.push('prekrsen sporazum');
  return reasons;
}

function ratioOf(own, their) {
  return their > 0 ? own / their : (own > 0 ? 2 : 1);
}

// Saveznici mete (savez iz diplomatije) koji nisu nasi: oni ulaze u rat kada je meta napadnuta.
function targetAlliesOf(world, targetId) {
  return world.treaties.filter((treaty) => treaty.kind === 'alliance' && [treaty.stateAId, treaty.stateBId].includes(targetId))
    .map((treaty) => (treaty.stateAId === targetId ? treaty.stateBId : treaty.stateAId))
    .filter((id) => id !== world.stateId && !world.ownStates.has(id) && !world.allies.has(id));
}

// Odnos poena: mi + nasi saveznici naspram mete + njenih saveznika + trenutnih neprijatelja
// (snaga vec vezana na drugim frontovima, REQ-SW-418, REQ-SW-545, REQ-SW-548).
function coalitionRatio(world, context, targetId, allies) {
  const ourIds = [world.stateId, ...world.allies, ...world.ownStates];
  const our = [...new Set(ourIds.map(Number))].reduce((sum, id) => sum + (context.armyPoints.get(id) ?? 0), 0);
  const enemyIds = [...(world.enemies ?? [])].map(Number);
  const their = [...new Set([targetId, ...allies, ...enemyIds])]
    .reduce((sum, id) => sum + (context.armyPoints.get(id) ?? 0), 0);
  return ratioOf(our, their);
}

function countActiveWars(world, context) {
  return context.wars.filter((war) => war.sides.A.includes(world.stateId) || war.sides.B.includes(world.stateId)).length;
}

// Snaga na granici; bez zajednicke granice odnos ukupnih poena.
function resolveFrontRatio(world, context, targetId) {
  const front = world.grid ? resolveFrontCells(world, new Set([world.stateId]), new Set([targetId])) : [];
  if (!front.length) return ratioOf(context.armyPoints.get(world.stateId) ?? 0, context.armyPoints.get(targetId) ?? 0);
  const centers = clusterSectors(world, front).map((sector) => sector.center);
  const near = (stateId) => context.units.filter((unit) => unit.stateId === stateId && centers.some((cell) => sumStrengthNear(world, [unit], cell, BORDER_RADIUS_KM) > 0))
    .reduce((sum, unit) => sum + unit.strength, 0);
  return ratioOf(near(world.stateId), near(targetId));
}

// Nadmoc je manja od snage na granici i odnosa prema meti sa saveznicima.
function resolveSuperiority(world, context, targetId) {
  const allies = targetAlliesOf(world, targetId);
  return { value: Math.min(resolveFrontRatio(world, context, targetId), coalitionRatio(world, context, targetId, allies)), allies: allies.length };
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
  const activeWars = countActiveWars(world, context);
  return listTargets(world, context).map((targetId) => {
    const superiority = resolveSuperiority(world, context, targetId);
    return {
      targetId,
      targetName: world.stateNames.get(targetId) ?? `Drzava ${targetId}`,
      tension: computeWarTension({
        relation: world.relationOf(world.stateId, targetId),
        casusBelli: collectCasusBelli(world, context, targetId),
        superiority: superiority.value,
        targetAllies: superiority.allies,
        militaristic: profile === 'militaristic',
        pact: hasPact(world, context, targetId),
        unRestricted: world.unMeasureCount > 0,
        poorFunds,
        activeWars
      })
    };
  }).sort((left, right) => right.tension.value - left.tension.value);
}

export { computeTargetTensions, loadMilitaryFunds };

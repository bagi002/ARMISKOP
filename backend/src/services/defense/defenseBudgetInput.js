import { STATE_BUDGET, resolveUnassignedBalance, splitIncomeByShares } from '../../../../shared/economy/index.js';
import { buildBudgetRequest, isAttackGoal, applyForcePlan } from '../../../../shared/military/index.js';
import { loadBudgetShares, loadPotBalances, syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { listStateArmyBudgets } from '../../repositories/armyBudget/armyBudgetPotRepository.js';
import { EMPTY_OBLIGATIONS, loadArmyObligations } from '../../repositories/armyBudget/armyBudgetObligationRepository.js';
import { loadGeneralArmy } from '../../repositories/general/generalArmyRepository.js';
import { loadGeneralWorld } from '../../repositories/general/generalWorldRepository.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadBestOffers } from '../general/generalMarketService.js';
import { resolveReferencePrices } from '../general/generalReferencePrices.js';
import { applyReformState } from './armyOrganizationService.js';
import { loadPlanningWeaponRoom } from '../exile/guerrillaWeaponRoom.js';
import { loadExpectedIncome } from '../finance/financeForecastService.js';

// Ulaz raspodjele budzeta vojski (REQ-SW-404, REQ-SW-405): kasa Vojska, ocekivani priliv i zahtjev svake vojske.
async function loadExpectedMilitaryIncome(simulationId, stateId) {
  const simulation = await loadEconomySimulation(simulationId);
  const forecast = await loadStateBudgetForecast(simulation, stateId, await loadStateTurnIncomes(simulation.id));
  const expectedIncome = await loadExpectedIncome(simulation, stateId, forecast);
  return Math.max(0, splitIncomeByShares(expectedIncome, await loadBudgetShares(stateId))[STATE_BUDGET.MILITARY] ?? 0);
}

async function loadArmyRequest(simulationId, stateId, armyId, offers, obligations, planningRoom) {
  const world = await loadGeneralWorld(simulationId, armyId);
  if (!world) return { mandatory: obligations.total, fill: 0, growth: 0 };
  const army = await loadGeneralArmy(simulationId, armyId);
  army.offers = offers;
  // Bez novca za naoruzanje koje KF clanici ne dozvoljava (REQ-SW-756) ni za RV i PVO preko odnosa 3:1 (REQ-SW-765).
  Object.assign(army, planningRoom);
  await applyReformState(army, { simulationId, stateId, armyId });
  applyForcePlan(army, world, { allowLead: false });
  army.referencePrices = resolveReferencePrices();
  const request = buildBudgetRequest(army, world, obligations);
  return { mandatory: request.mandatory, fill: request.fill, growth: request.growth };
}

// null kada drzava nema podijeljen budzet; world je stanje iz loadDefenseWorld.
async function loadDefenseBudgetInput(world, reserveCost = 0) {
  await syncStatePots(world.stateId);
  const balances = await loadPotBalances(world.stateId);
  if (!balances) return null;
  const military = balances[STATE_BUDGET.MILITARY];
  const budgets = await listStateArmyBudgets(world.stateId);
  const obligations = await loadArmyObligations(world.simulationId, world.stateId);
  const offers = await loadBestOffers(world.simulationId, world.stateId);
  const goalsById = new Map(world.armies.map((army) => [army.armyId, army.goals]));
  const armies = [];
  const planningRoom = await loadPlanningWeaponRoom(world.simulationId, world.stateId);
  // Visak vojske koja se gasi nije u world.armies i ne dobija udio (REQ-SW-766).
  for (const budget of budgets.filter((entry) => goalsById.has(entry.armyId))) {
    const owed = obligations.get(budget.armyId) ?? EMPTY_OBLIGATIONS;
    armies.push({
      armyId: budget.armyId, name: budget.name, balance: budget.balance, percent: budget.percent, obligations: owed.total,
      request: await loadArmyRequest(world.simulationId, world.stateId, budget.armyId, offers, owed, planningRoom),
      atWar: world.enemies.size > 0,
      attack: (goalsById.get(budget.armyId) ?? []).some((goal) => isAttackGoal(goal.kind))
    });
  }
  return {
    income: await loadExpectedMilitaryIncome(world.simulationId, world.stateId),
    militaryBalance: military,
    unassignedBalance: resolveUnassignedBalance(military, budgets.map((budget) => budget.balance)),
    reserveCost,
    armies
  };
}

export { loadDefenseBudgetInput, loadExpectedMilitaryIncome };

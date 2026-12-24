import {
  STATE_BUDGET,
  resolveCoverageTurns,
  resolveSpendableBalance,
  resolveUnassignedBalance,
  sumArmyShares
} from '../../../../shared/economy/index.js';
import { loadPotBalances, syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { all } from '../../config/database.js';
import {
  findBudgetArmy,
  listArmyTurnExpenses,
  listStateArmyBudgets
} from '../../repositories/armyBudget/armyBudgetPotRepository.js';
import {
  EMPTY_OBLIGATIONS,
  loadArmyObligation,
  loadArmyObligations,
  loadSimulationTurn
} from '../../repositories/armyBudget/armyBudgetObligationRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { conflictError } from '../warErrors.js';

function groupLastTurnExpenses(rows) {
  const byArmy = new Map();
  rows.forEach(({ armyId, category, amount }) => {
    const entry = byArmy.get(armyId) ?? { total: 0, byCategory: {} };
    entry.total += amount;
    entry.byCategory[category] = (entry.byCategory[category] ?? 0) + amount;
    byArmy.set(armyId, entry);
  });
  return byArmy;
}

function presentArmyBudget(army, obligations, lastTurn) {
  return {
    armyId: army.armyId,
    name: army.name,
    percent: army.percent,
    balance: army.balance,
    obligations,
    spendable: resolveSpendableBalance(army.balance, obligations.total),
    coverageTurns: resolveCoverageTurns(army.balance, obligations.total),
    lastTurnExpenses: lastTurn ?? { total: 0, byCategory: {} }
  };
}

async function loadBudgetState(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  await syncStatePots(state.id);
  const balances = await loadPotBalances(state.id);
  if (!balances) throw conflictError('Ova država nema podijeljen budžet (UN vojske troše iz UN trezora).', 'budget_not_split');
  return { simulation, state, military: balances[STATE_BUDGET.MILITARY] };
}

// Pregled budzeta vojski drzave (REQ-SW-387).
async function presentStateArmyBudgets(simulationId, stateId, military) {
  const armies = await listStateArmyBudgets(stateId);
  const obligations = await loadArmyObligations(simulationId, stateId);
  const turn = await loadSimulationTurn(simulationId);
  const lastTurn = groupLastTurnExpenses(await listArmyTurnExpenses(stateId, turn - 1));
  const assignedPercent = sumArmyShares(armies);
  return {
    stateId,
    military,
    unassigned: {
      balance: resolveUnassignedBalance(military, armies.map((army) => army.balance)),
      percent: Math.max(0, 100 - assignedPercent)
    },
    lastTurnNumber: turn - 1,
    armies: armies.map((army) => presentArmyBudget(army, obligations.get(army.armyId) ?? EMPTY_OBLIGATIONS, lastTurn.get(army.armyId)))
  };
}

async function getStateArmyBudgets(simulationIdValue, stateIdValue) {
  const { simulation, state, military } = await loadBudgetState(simulationIdValue, stateIdValue);
  return presentStateArmyBudgets(simulation.id, state.id, military);
}

// Budzet jedne vojske; UN vojske trose iz trezora (starting_budget UN entiteta) (REQ-SW-560).
async function loadUnArmyTreasurySummary(armyId) {
  const [row] = await all(
    `
      SELECT a.id, a.state_id, a.simulation_id, COALESCE(s.starting_budget, 0) AS treasury,
             COALESCE(s.is_un_entity, 0) AS is_un
      FROM simulation_armies a
      JOIN simulation_states s ON s.id = a.state_id
      WHERE a.id = ?;
    `,
    [armyId]
  );
  if (!row || Number(row.is_un) !== 1) return null;
  const balance = Number(row.treasury) || 0;
  return {
    balance,
    percent: 100,
    obligations: EMPTY_OBLIGATIONS,
    spendable: balance,
    coverageTurns: null,
    isUnTreasury: true
  };
}

async function loadArmyBudgetSummary(armyId) {
  const army = await findBudgetArmy(armyId);
  if (!army) return loadUnArmyTreasurySummary(armyId);
  const balances = await loadPotBalances(army.stateId);
  if (!balances) return null;
  const obligations = await loadArmyObligation(army.simulationId, army.stateId, army.armyId);
  return {
    balance: army.balance,
    percent: army.percent,
    obligations,
    spendable: resolveSpendableBalance(army.balance, obligations.total),
    coverageTurns: resolveCoverageTurns(army.balance, obligations.total)
  };
}

export { getStateArmyBudgets, loadArmyBudgetSummary, loadBudgetState, presentStateArmyBudgets };

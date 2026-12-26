import test from 'node:test';
import assert from 'node:assert/strict';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import {
  BUDGET_KEYS, DEFAULT_BUDGET_SHARES, STATE_BUDGET, STATE_EXPENSE, resolveExpenseBudget, splitIncomeByShares, sumMandatoryByBudget
} from '../../../shared/economy/index.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { loadPotBalances } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { loadStateTurnIncomes } = await import('../../src/repositories/simulationStateIncomeRepository.js');
const { addToArmyPot, findBudgetArmy, saveArmyShares } = await import('../../src/repositories/armyBudget/armyBudgetPotRepository.js');

// REQ-SW-739 (namjerna odluka vlasnika igre, Issue #17 i #72): doprinos konfederaciji je contribution_percent BRUTO
// prihoda poteza (kao u v1.0.0), placa se samo kroz kasu Spoljne obaveze, koja smije otici u minus.
const CONTRIBUTION = STATE_EXPENSE.CONFEDERATION_CONTRIBUTION;
const cents = (value) => Math.round(Number(value) * 100);
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 0.05, `${message}: ${actual} / ${expected}`);

async function createMemberOfConfederation(percent) {
  const simulationId = await createEconomySimulation();
  const memberId = await stateIdByName(simulationId, 'Sever');
  const confederationId = await stateIdByName(simulationId, 'Jug');
  await run('UPDATE simulation_states SET is_confederation = 1 WHERE id = ?;', [confederationId]);
  await run(
    `INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent)
     VALUES (?, ?, ?, ?);`,
    [simulationId, confederationId, memberId, percent]
  );
  await run('UPDATE simulation_states SET starting_budget = 0 WHERE id = ?;', [memberId]);
  await run('UPDATE simulation_state_budget_pots SET balance = 0 WHERE state_id = ?;', [memberId]);
  await run('DELETE FROM simulation_army_budget_pots WHERE state_id = ?;', [memberId]);
  return { simulationId, memberId, confederationId };
}

const budgetOf = async (id) => Number((await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [id]))[0].starting_budget);

test('cent podjela priliva: nijedan dio nije negativan i zbir je tacan', () => {
  const shares = { military: 25, education: 25, industry: 25, infrastructure: 25, foreign: 0 };
  [0.01, 0.02, 0.03].forEach((amount) => {
    const parts = splitIncomeByShares(amount, shares);
    Object.values(parts).forEach((part) => assert.ok(part >= 0));
    assert.equal(cents(Object.values(parts).reduce((total, value) => total + value, 0)), cents(amount));
  });
});

test('doprinos 95% bruto prihoda placa se samo kroz Spoljne obaveze (smije u minus), ostale kase i vojska zadrzavaju cijeli priliv', async () => {
  const { simulationId, memberId, confederationId } = await createMemberOfConfederation(95);
  const armyId = Number((await run('INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, ?);', [simulationId, memberId, 'Prva'])).lastID);
  await saveArmyShares(memberId, [{ armyId, percent: 100 }]);
  await addToArmyPot(armyId, 0);
  const confederationBefore = await budgetOf(confederationId);

  await executeSimulationNextTurn(simulationId);

  const incomes = await all('SELECT category, amount FROM simulation_state_turn_incomes WHERE state_id = ? AND turn_number = 0;', [memberId]);
  const expenses = await all('SELECT category, amount FROM simulation_state_turn_expenses WHERE state_id = ? AND turn_number = 0;', [memberId]);
  assert.ok(incomes.length >= 2, 'teritorija i bar jos jedan izvor prihoda');
  const gross = incomes.reduce((total, row) => total + Number(row.amount), 0);
  const paid = Number(expenses.find((row) => row.category === CONTRIBUTION).amount);
  near(paid, gross * 0.95, 'doprinos je 95% bruto prihoda');

  const pots = await loadPotBalances(memberId);
  const shares = Object.fromEntries((await all('SELECT category, percent FROM simulation_state_budget_shares WHERE state_id = ?;', [memberId])).map((row) => [row.category, Number(row.percent)]));
  const own = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
  expenses.filter((row) => row.category !== CONTRIBUTION).forEach((row) => { own[resolveExpenseBudget(row.category)] += Number(row.amount); });
  BUDGET_KEYS.filter((key) => key !== STATE_BUDGET.FOREIGN).forEach((key) => {
    near(pots[key], gross * shares[key] / 100 - own[key], `${key} zadrzava cijeli priliv`);
  });
  near(pots.foreign, gross * shares.foreign / 100 - paid - own.foreign, 'Spoljne obaveze placaju cijeli doprinos');
  assert.ok(shares.foreign > DEFAULT_BUDGET_SHARES.foreign, 'minimum podize procenat Spoljnih obaveza da pokrije doprinos (v1.0.0)');
  near((await findBudgetArmy(armyId)).balance, gross * shares.military / 100, 'budzet vojske netaknut doprinosom');

  const [received] = await all(
    "SELECT amount FROM simulation_state_turn_incomes WHERE state_id = ? AND turn_number = 0 AND category = 'confederation_contribution';", [confederationId]
  );
  assert.equal(cents(received.amount), cents(paid), 'konfederacija dobija cijeli iznos');
  const [state] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [memberId]);
  assert.equal(cents(Object.values(pots).reduce((total, value) => total + value, 0)), cents(Number(state.starting_budget)), 'zbir kasa = ukupan budzet');
  assert.ok((await budgetOf(confederationId)) - confederationBefore >= paid - 0.005, 'budzet konfederacije raste za doprinos');
});

test('doprinos se skida samo sa kase Spoljne obaveze, koja smije otici u minus; ostale kase se ne diraju', async () => {
  const { memberId } = await createMemberOfConfederation(95);
  await run('UPDATE simulation_state_budget_pots SET balance = 1000 WHERE state_id = ?;', [memberId]);
  const { recordStateExpense } = await import('../../src/repositories/simulationStateExpenseRepository.js');
  await recordStateExpense(memberId, CONTRIBUTION, 5000);
  const pots = await loadPotBalances(memberId);
  assert.equal(cents(pots.foreign), cents(1000 - 5000), 'Spoljne obaveze u minusu (namjerno)');
  BUDGET_KEYS.filter((key) => key !== STATE_BUDGET.FOREIGN).forEach((key) => assert.equal(pots[key], 1000, `${key} netaknuta`));
});

test('prognoza i pregled budzeta: doprinos je procenat bruto prihoda i obaveza kase Spoljne obaveze', async () => {
  const { simulationId, memberId } = await createMemberOfConfederation(95);
  const turnIncomes = await loadStateTurnIncomes(simulationId);
  const gross = turnIncomes.incomes.get(memberId).grossIncome;
  const forecast = turnIncomes.contributions.find((entry) => entry.memberStateId === memberId);
  assert.ok(gross > 0 && forecast, 'clanica ima prihod i doprinos');
  near(forecast.amount, gross * 0.95, 'prognoza doprinosa');
  const mandatory = sumMandatoryByBudget([{ key: CONTRIBUTION, amount: forecast.amount }]);
  assert.equal(cents(mandatory.foreign), cents(forecast.amount), 'obaveza kase Spoljne obaveze');
  BUDGET_KEYS.filter((key) => key !== STATE_BUDGET.FOREIGN).forEach((key) => assert.equal(mandatory[key], 0));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from './economyTestHarness.js';
import { BUDGET_KEYS, DEFAULT_BUDGET_SHARES, STATE_BUDGET, STATE_EXPENSE, splitIncomeByShares } from '../../shared/economy/index.js';

const { executeSimulationNextTurn } = await import('../src/repositories/simulationTurnRepository.js');
const { loadPotBalances } = await import('../src/repositories/simulationStateBudgetPotRepository.js');
const { loadStateTurnIncomes } = await import('../src/repositories/simulationStateIncomeRepository.js');
const { addToArmyPot, findBudgetArmy, saveArmyShares } = await import('../src/repositories/armyBudget/armyBudgetPotRepository.js');

// REQ-SW-739 (Issue #72): doprinos konfederaciji je contribution_percent priliva kase Spoljne obaveze, ne bruto prihoda.
const CONTRIBUTION = STATE_EXPENSE.CONFEDERATION_CONTRIBUTION;
const cents = (value) => Math.round(Number(value) * 100);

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

test('doprinos 95%: placa se samo iz kase Spoljne obaveze, ostale kase i vojska zadrzavaju cijeli priliv', async () => {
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
  const foreignInflow = gross * DEFAULT_BUDGET_SHARES.foreign / 100;
  const paid = Number(expenses.find((row) => row.category === CONTRIBUTION).amount);
  assert.ok(Math.abs(paid - foreignInflow * 0.95) < 0.05, `doprinos ${paid} nije 95% priliva Spoljnih obaveza ${foreignInflow}`);
  assert.ok(paid < gross * 0.2, 'doprinos nije procenat ukupnog prihoda');

  const pots = await loadPotBalances(memberId);
  const own = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
  const { resolveExpenseBudget } = await import('../../shared/economy/index.js');
  expenses.filter((row) => row.category !== CONTRIBUTION).forEach((row) => { own[resolveExpenseBudget(row.category)] += Number(row.amount); });
  BUDGET_KEYS.filter((key) => key !== STATE_BUDGET.FOREIGN).forEach((key) => {
    const full = gross * DEFAULT_BUDGET_SHARES[key] / 100;
    assert.ok(Math.abs(pots[key] - (full - own[key])) < 0.05, `${key}: ${pots[key]} / ${full - own[key]}`);
  });
  assert.ok(Math.abs(pots.foreign - (foreignInflow - paid - own.foreign)) < 0.05, 'Spoljne obaveze: priliv - doprinos');
  assert.ok(pots.foreign + own.foreign >= foreignInflow * 0.05 - 0.05, 'kasa Spoljne obaveze nije otisla u minus zbog doprinosa');
  const army = (await findBudgetArmy(armyId)).balance;
  assert.ok(Math.abs(army - gross * DEFAULT_BUDGET_SHARES.military / 100) < 0.05, `vojska ${army} dobija cijeli priliv kase Vojska`);
  assert.ok(army <= pots.military + 0.005 + own.military, 'budzet vojske ne prelazi kasu Vojska');

  const [received] = await all(
    "SELECT amount FROM simulation_state_turn_incomes WHERE state_id = ? AND turn_number = 0 AND category = 'confederation_contribution';", [confederationId]
  );
  assert.equal(cents(received.amount), cents(paid), 'knjiga prihoda konfederacije == rashod clanice');
  const [otherIncome] = await all(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM simulation_state_turn_incomes WHERE state_id = ? AND turn_number = 0 AND category <> 'confederation_contribution';", [confederationId]
  );
  const [confederationExpenses] = await all('SELECT COALESCE(SUM(amount), 0) AS total FROM simulation_state_turn_expenses WHERE state_id = ? AND turn_number = 0;', [confederationId]);
  assert.ok(
    Math.abs((await budgetOf(confederationId)) - confederationBefore - paid - Number(otherIncome.total) + Number(confederationExpenses.total)) < 0.05,
    'budzet konfederacije raste za placeno'
  );
  const [state] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [memberId]);
  assert.equal(cents(Number(state.starting_budget)), cents(gross - paid - expenses.filter((row) => row.category !== CONTRIBUTION).reduce((total, row) => total + Number(row.amount), 0)), 'budzet clanice = prihod - placeno - ostali rashodi');
  assert.equal(cents(Object.values(pots).reduce((total, value) => total + value, 0)), cents(Number(state.starting_budget)), 'zbir kasa = ukupan budzet');
});

test('prognoza (pregled budzeta) koristi istu osnovu: procenat priliva kase Spoljne obaveze', async () => {
  const { simulationId, memberId } = await createMemberOfConfederation(95);
  await setStateBudget(memberId, 0);
  const incomes = await loadStateTurnIncomes(simulationId);
  const gross = incomes.incomes.get(memberId).grossIncome;
  const forecast = incomes.contributions.find((entry) => entry.memberStateId === memberId);
  assert.ok(gross > 0 && forecast, 'clanica ima prihod i doprinos');
  assert.ok(Math.abs(forecast.amount - gross * 0.15 * 0.95) < 0.01, `prognoza ${forecast.amount} / ${gross * 0.15 * 0.95}`);
});

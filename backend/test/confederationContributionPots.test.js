import test from 'node:test';
import assert from 'node:assert/strict';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from './economyTestHarness.js';
import {
  BUDGET_KEYS, DEFAULT_BUDGET_SHARES, STATE_BUDGET, STATE_EXPENSE, netSharedExpenses, planExpenseDraw, resolveBudgetPlan,
  resolveExpenseBudget, splitIncomeByShares, splitMilitaryCharge, splitMilitaryIncome
} from '../../shared/economy/index.js';

const { executeSimulationNextTurn } = await import('../src/repositories/simulationTurnRepository.js');
const { recordStateExpense } = await import('../src/repositories/simulationStateExpenseRepository.js');
const { recordStateIncome } = await import('../src/repositories/simulationStateIncomeLedgerRepository.js');
const { loadBudgetShares, loadPotBalances, saveBudgetShares: saveShares, syncSimulationPots } = await import('../src/repositories/simulationStateBudgetPotRepository.js');
const { addToArmyPot, findArmyTurnIncome, findBudgetArmy, saveArmyShares, sumStateArmyBalances } =
  await import('../src/repositories/armyBudget/armyBudgetPotRepository.js');

// REQ-SW-739: doprinos konfederaciji se skida sa svih kasa po procentima priliva, ne samo sa Spoljnih obaveza.
const CONTRIBUTION = STATE_EXPENSE.CONFEDERATION_CONTRIBUTION;
const zeroPots = () => Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
const sum = (parts) => Math.round(Object.values(parts).reduce((total, value) => total + value, 0) * 100) / 100;
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 0.05, `${message}: ${actual} / ${expected}`);

async function createArmy(simulationId, stateId, name) {
  return Number((await run('INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, ?);', [simulationId, stateId, name])).lastID);
}

test('doprinos se dijeli po procentima priliva, a zbir je tacan iznos', () => {
  assert.deepEqual(planExpenseDraw(DEFAULT_BUDGET_SHARES, CONTRIBUTION, 9500), splitIncomeByShares(9500, DEFAULT_BUDGET_SHARES));
  assert.equal(sum(planExpenseDraw({ military: 33, education: 17, industry: 21, infrastructure: 14, foreign: 15 }, CONTRIBUTION, 1000.01)), 1000.01);
  assert.equal(sum(planExpenseDraw(DEFAULT_BUDGET_SHARES, CONTRIBUTION, -5)), 0);
  assert.deepEqual(planExpenseDraw(DEFAULT_BUDGET_SHARES, STATE_EXPENSE.UN_TAX, 40), { foreign: 40 });
});

test('prazne kase: doprinos od 95% ne dize minimum Spoljnih obaveza', () => {
  const plan = resolveBudgetPlan({
    shares: DEFAULT_BUDGET_SHARES, balances: zeroPots(), obligationItems: [{ key: CONTRIBUTION, amount: 9500 }], expectedIncome: 10000
  });
  assert.equal(plan.changed, false);
  assert.deepEqual(plan.minimums, zeroPots());
  assert.deepEqual(plan.mandatory, splitIncomeByShares(9500, DEFAULT_BUDGET_SHARES));
});

test('minimum se racuna od priliva poslije doprinosa, pa kasa pokriva i svoj dio i svoje obaveze', () => {
  const items = [{ key: CONTRIBUTION, amount: 5000 }, { key: STATE_EXPENSE.UN_TAX, amount: 1000 }];
  assert.deepEqual(netSharedExpenses(items, 10000), { obligationItems: [items[1]], expectedIncome: 5000 });
  const plan = resolveBudgetPlan({ shares: DEFAULT_BUDGET_SHARES, balances: zeroPots(), obligationItems: items, expectedIncome: 10000 });
  assert.equal(plan.minimums.foreign, 20);
  assert.equal(splitIncomeByShares(10000, plan.shares).foreign, plan.mandatory.foreign);
});

test('vojske placaju doprinos kao sto primaju priliv; centi ne prave minus nerasporedjenog dijela', () => {
  const shares = [{ armyId: 1, percent: 33 }, { armyId: 2, percent: 33 }];
  const income = splitMilitaryIncome(100.01, shares);
  const charge = splitMilitaryCharge(95.02, shares);
  shares.forEach(({ armyId }) => assert.ok(income.get(armyId) >= charge.get(armyId)));
  const total = (parts) => [...parts.values()].reduce((all_, value) => all_ + value, 0);
  assert.ok(100.01 - 95.02 - (total(income) - total(charge)) >= 0);
});

test('vec rasporedjen novac vojske ostaje pokriven kasom Vojska poslije doprinosa', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(stateId, 0);
  await run('DELETE FROM simulation_army_budget_pots WHERE state_id = ?;', [stateId]);
  await run('UPDATE simulation_state_budget_pots SET balance = CASE category WHEN ? THEN 100 ELSE 0 END WHERE state_id = ?;', [STATE_BUDGET.MILITARY, stateId]);
  const armyId = await createArmy(simulationId, stateId, 'Prva');
  await saveArmyShares(stateId, [{ armyId, percent: 100 }]);
  await addToArmyPot(armyId, 100);

  await recordStateIncome(stateId, 'city_tax', 1000);
  await recordStateExpense(stateId, CONTRIBUTION, 950);

  const military = (await loadPotBalances(stateId)).military;
  near(military, 100 + 50 * (await loadBudgetShares(stateId)).military / 100, 'kasa Vojska');
  near((await findBudgetArmy(armyId)).balance, military, 'budzet vojske prati kasu');
});

test('kompletan potez sa praznim kasama i vise izvora prihoda: svaka kasa dobija svoj dio neto prihoda', async () => {
  const simulationId = await createEconomySimulation();
  const memberId = await stateIdByName(simulationId, 'Sever');
  const confederationId = await stateIdByName(simulationId, 'Jug');
  await run('UPDATE simulation_states SET is_confederation = 1 WHERE id = ?;', [confederationId]);
  await run(
    `INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent)
     VALUES (?, ?, ?, 95);`,
    [simulationId, confederationId, memberId]
  );
  await run('UPDATE simulation_states SET starting_budget = 0 WHERE id = ?;', [memberId]);
  await run('UPDATE simulation_state_budget_pots SET balance = 0 WHERE state_id = ?;', [memberId]);
  await run('DELETE FROM simulation_army_budget_pots WHERE state_id = ?;', [memberId]);
  const armyId = await createArmy(simulationId, memberId, 'Prva');
  await saveArmyShares(memberId, [{ armyId, percent: 100 }]);
  const sharesBefore = await loadBudgetShares(memberId);

  await executeSimulationNextTurn(simulationId);

  const incomes = await all('SELECT category, amount FROM simulation_state_turn_incomes WHERE state_id = ? AND turn_number = 0;', [memberId]);
  const expenses = await all('SELECT category, amount FROM simulation_state_turn_expenses WHERE state_id = ? AND turn_number = 0;', [memberId]);
  assert.ok(incomes.length >= 2, 'teritorija i bar jos jedan izvor prihoda');
  const gross = incomes.reduce((total, row) => total + Number(row.amount), 0);
  const paid = Number(expenses.find((row) => row.category === CONTRIBUTION).amount);
  near(paid, gross * 0.95, 'ukupan doprinos je nepromijenjen');
  const [received] = await all(
    "SELECT amount FROM simulation_state_turn_incomes WHERE state_id = ? AND turn_number = 0 AND category = 'confederation_contribution';", [confederationId]
  );
  assert.equal(Number(received.amount), paid);

  const shares = await loadBudgetShares(memberId);
  assert.deepEqual(shares, sharesBefore, 'doprinos ne preusmjerava priliv u Spoljne obaveze');
  const own = zeroPots();
  expenses.filter((row) => row.category !== CONTRIBUTION).forEach((row) => { own[resolveExpenseBudget(row.category)] += Number(row.amount); });
  const pots = await loadPotBalances(memberId);
  const net = splitIncomeByShares(gross - paid, shares);
  BUDGET_KEYS.forEach((key) => near(pots[key], net[key] - own[key], key));
  const [state] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [memberId]);
  near(sum(pots), Number(state.starting_budget), 'zbir kasa je budzet drzave');
  assert.ok(await sumStateArmyBalances(memberId) <= pots.military + 0.005, `budzeti vojski ${await sumStateArmyBalances(memberId)} veci od kase ${pots.military}`);
});

// Recenzija: centi se dijele jednim cjelobrojnim zbirom (najveci ostatak), bez negativnih dijelova.
test('doprinos od 0,02 EUR na cetiri kase od 25% nikad ne daje negativan dio', () => {
  const shares = { military: 25, education: 25, industry: 25, infrastructure: 25, foreign: 0 };
  [0.01, 0.02, 0.03].forEach((amount) => {
    const parts = planExpenseDraw(shares, CONTRIBUTION, amount);
    Object.values(parts).forEach((part) => assert.ok(part >= 0, `negativan dio ${JSON.stringify(parts)}`));
    assert.equal(sum(parts), amount);
  });
  assert.equal(planExpenseDraw(shares, CONTRIBUTION, 0.02).foreign, 0);
});

test('odbitak doprinosa po vojsci nikad ne prelazi njen priliv iz istog poteza', () => {
  const shares = [{ armyId: 1, percent: 50 }, { armyId: 2, percent: 50 }];
  // Vojska prima 0,03 i placa 0,03 doprinosa: svaka vojska je neto 0.
  const income = splitMilitaryIncome(0.03, shares);
  const charge = splitMilitaryCharge(0.03, shares);
  shares.forEach(({ armyId }) => assert.equal(charge.get(armyId) ?? 0, income.get(armyId) ?? 0, `vojska ${armyId}`));
  for (let cents = 0; cents <= 40; cents += 1) {
    const three = [{ armyId: 1, percent: 34 }, { armyId: 2, percent: 33 }, { armyId: 3, percent: 33 }];
    const inflow = splitMilitaryIncome(cents / 100, three);
    const outflow = splitMilitaryCharge(cents / 100, three);
    three.forEach(({ armyId }) => assert.ok((outflow.get(armyId) ?? 0) <= (inflow.get(armyId) ?? 0), `${cents} c, vojska ${armyId}`));
  }
});

test('vise izvora prihoda (1,01 i 2,01) i doprinos 100%: odbitak svake vojske je najvise njen knjizeni priliv', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(stateId, 0);
  await run('DELETE FROM simulation_army_budget_pots WHERE state_id = ?;', [stateId]);
  await run('UPDATE simulation_state_budget_pots SET balance = 0 WHERE state_id = ?;', [stateId]);
  const { saveBudgetShares } = await import('../src/repositories/simulationStateBudgetPotRepository.js');
  await saveBudgetShares(stateId, { military: 100, education: 0, industry: 0, infrastructure: 0, foreign: 0 });
  const first = await createArmy(simulationId, stateId, 'Prva');
  const second = await createArmy(simulationId, stateId, 'Druga');
  await saveArmyShares(stateId, [{ armyId: first, percent: 50 }, { armyId: second, percent: 50 }]);
  await addToArmyPot(first, 10);
  await addToArmyPot(second, 10);

  await recordStateIncome(stateId, 'city_tax', 1.01);
  await recordStateIncome(stateId, 'territory_income', 2.01);
  const booked = [await findArmyTurnIncome(first), await findArmyTurnIncome(second)];
  booked.forEach((entry) => near(entry.income, 1.5, 'knjizeni priliv vojske'));
  await recordStateExpense(stateId, CONTRIBUTION, 3.02);

  for (const [armyId, entry] of [[first, booked[0]], [second, booked[1]]]) {
    const after = await findArmyTurnIncome(armyId);
    assert.ok(after.deducted <= entry.income + 1e-9, `odbitak ${after.deducted} veci od priliva ${entry.income}`);
    assert.ok((await findBudgetArmy(armyId)).balance >= 10 - 1e-9, 'ranije rasporedjen novac je netaknut');
  }
  const military = (await loadPotBalances(stateId)).military;
  assert.ok(await sumStateArmyBalances(stateId) <= 20 + 0.005 + Math.max(0, military), 'zbir budzeta vojski ne prelazi kasu');
  near(military, 0, 'kasa Vojska poslije doprinosa jednakog prihodu');
});

test('doprinos naplacen prije dijela prihoda: vojske ga odbijaju iz kasnijeg priliva istog poteza, ne iz ranijeg novca', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(stateId, 0);
  await run('DELETE FROM simulation_army_budget_pots WHERE state_id = ?;', [stateId]);
  await run('UPDATE simulation_state_budget_pots SET balance = 0 WHERE state_id = ?;', [stateId]);
  const { saveBudgetShares } = await import('../src/repositories/simulationStateBudgetPotRepository.js');
  await saveBudgetShares(stateId, { military: 100, education: 0, industry: 0, infrastructure: 0, foreign: 0 });
  const first = await createArmy(simulationId, stateId, 'Prva');
  const second = await createArmy(simulationId, stateId, 'Druga');
  await saveArmyShares(stateId, [{ armyId: first, percent: 50 }, { armyId: second, percent: 50 }]);
  await addToArmyPot(first, 10);
  await addToArmyPot(second, 10);

  await recordStateIncome(stateId, 'territory_income', 1.01);
  await recordStateExpense(stateId, CONTRIBUTION, 3.02);
  assert.ok((await findBudgetArmy(first)).balance >= 10 - 1e-9 && (await findBudgetArmy(second)).balance >= 10 - 1e-9, 'ranije stanje netaknuto');
  await recordStateIncome(stateId, 'city_tax', 2.01);

  for (const armyId of [first, second]) {
    const entry = await findArmyTurnIncome(armyId);
    near(entry.income, 1.5, 'priliv');
    assert.ok(entry.deducted <= entry.income + 1e-9, 'odbitak <= priliv');
    assert.ok((await findBudgetArmy(armyId)).balance >= 10 - 1e-9, 'budzet vojske nije ispod ranijeg stanja');
  }
});

for (const contributionFirst of [false, true]) {
  test(`kase 20/80, prilivi 1,02 i 2,02, doprinos 3,04 (${contributionFirst ? 'prije drugog priliva' : 'poslije priliva'}): kasa placa knjizeni priliv, vojska ostaje pokrivena`, async () => {
    const simulationId = await createEconomySimulation();
    const stateId = await stateIdByName(simulationId, 'Sever');
    await setStateBudget(stateId, 0);
    await run('DELETE FROM simulation_army_budget_pots WHERE state_id = ?;', [stateId]);
    await run('UPDATE simulation_state_budget_pots SET balance = CASE category WHEN ? THEN 100 ELSE 0 END WHERE state_id = ?;', [STATE_BUDGET.MILITARY, stateId]);
    const { saveBudgetShares } = await import('../src/repositories/simulationStateBudgetPotRepository.js');
    await saveBudgetShares(stateId, { military: 20, education: 80, industry: 0, infrastructure: 0, foreign: 0 });
    const armyId = await createArmy(simulationId, stateId, 'Prva');
    await saveArmyShares(stateId, [{ armyId, percent: 100 }]);
    await addToArmyPot(armyId, 100);

    await recordStateIncome(stateId, 'territory_income', 1.02);
    if (contributionFirst) await recordStateExpense(stateId, CONTRIBUTION, 3.04);
    await recordStateIncome(stateId, 'city_tax', 2.02);
    if (!contributionFirst) await recordStateExpense(stateId, CONTRIBUTION, 3.04);

    const pots = await loadPotBalances(stateId);
    assert.equal(Math.round(pots.military * 100), 10000, 'Vojska: 100 + 0,60 priliva - 0,60 doprinosa');
    assert.equal(Math.round(pots.education * 100), 1, 'Obrazovanje: 2,44 priliva - 2,43 doprinosa');
    const army = (await findBudgetArmy(armyId)).balance;
    assert.ok(army <= pots.military + 1e-9, `vojska ${army} veca od kase ${pots.military}`);
    assert.ok(army >= 100 - 1e-9, 'ranije rasporedjen novac vojske netaknut');
  });
}

test('kompletan potez kroz promjenu broja poteza i syncStatePots: ukupan budzet = zbir kasa, vojska zadrzava 100', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  const confederationId = await stateIdByName(simulationId, 'Jug');
  await run('UPDATE simulation_states SET is_confederation = 1 WHERE id = ?;', [confederationId]);
  await run(
    `INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent)
     VALUES (?, ?, ?, 100);`,
    [simulationId, confederationId, stateId]
  );
  await run('UPDATE simulation_states SET starting_budget = 100 WHERE id = ?;', [stateId]);
  const budgetOf = async (id) => Number((await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [id]))[0].starting_budget);
  const confederationBefore = await budgetOf(confederationId);
  await run('DELETE FROM simulation_army_budget_pots WHERE state_id = ?;', [stateId]);
  await run('UPDATE simulation_state_budget_pots SET balance = CASE category WHEN ? THEN 100 ELSE 0 END WHERE state_id = ?;', [STATE_BUDGET.MILITARY, stateId]);
  await saveShares(stateId, { military: 80, education: 20, industry: 0, infrastructure: 0, foreign: 0 });
  const armyId = await createArmy(simulationId, stateId, 'Prva');
  await saveArmyShares(stateId, [{ armyId, percent: 100 }]);
  await addToArmyPot(armyId, 100);

  // Prihodi poteza dizu ukupan budzet; doprinos 100% (3,06) naplacen izmedju prihoda.
  await run('UPDATE simulation_states SET starting_budget = starting_budget + 1.03 WHERE id = ?;', [stateId]);
  await recordStateIncome(stateId, 'territory_income', 1.03);
  await recordStateExpense(stateId, CONTRIBUTION, 3.06);
  await run('UPDATE simulation_states SET starting_budget = starting_budget + 2.03 WHERE id = ?;', [stateId]);
  await recordStateIncome(stateId, 'city_tax', 2.03);
  await run('UPDATE simulations SET turn_number = turn_number + 1 WHERE id = ?;', [simulationId]);
  await syncSimulationPots(simulationId);

  const pots = await loadPotBalances(stateId);
  const [state] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]);
  assert.equal(Math.round(Number(state.starting_budget) * 100), Math.round(sum(pots) * 100), 'ukupan budzet = zbir kasa');
  const army = (await findBudgetArmy(armyId)).balance;
  assert.ok(pots.military + 1e-9 >= army, `Vojska ${pots.military} ispod budzeta vojske ${army}`);
  assert.equal(Math.round(army * 100), 10000, 'vojska zadrzava 100');
  const memberDecrease = 100 + 1.03 + 2.03 - Number(state.starting_budget);
  const confederationIncrease = (await budgetOf(confederationId)) - confederationBefore;
  assert.equal(Math.round(memberDecrease * 100), Math.round(confederationIncrease * 100), 'placeno clanice == primljeno konfederacije');
  assert.ok(confederationIncrease > 0, 'konfederacija je primila doprinos');
  const [expense] = await all('SELECT COALESCE(SUM(amount), 0) AS total FROM simulation_state_turn_expenses WHERE state_id = ? AND category = ?;', [stateId, CONTRIBUTION]);
  const [income] = await all("SELECT COALESCE(SUM(amount), 0) AS total FROM simulation_state_turn_incomes WHERE state_id = ? AND category = 'confederation_contribution';", [confederationId]);
  assert.equal(Math.round(Number(expense.total) * 100), Math.round(memberDecrease * 100), 'knjiga rashoda clanice == placeno');
  assert.equal(Math.round(Number(income.total) * 100), Math.round(memberDecrease * 100), 'knjiga prihoda konfederacije == placeno');
});

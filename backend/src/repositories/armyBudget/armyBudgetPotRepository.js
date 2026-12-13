import { all, run } from '../../config/database.js';
import { roundCents } from '../../../../shared/economy/armyBudgetPolicy.js';

// Budzeti vojski (REQ-SW-381): stanje, procenat priliva i knjiga rashoda po vojsci.
// Vojska UN entiteta nema budzet (null).
async function findBudgetArmy(armyId) {
  const [row] = await all(
    `SELECT a.id, a.name, a.state_id, a.simulation_id, COALESCE(s.is_un_entity, 0) AS is_un_entity,
            COALESCE(p.balance, 0) AS balance, COALESCE(sh.percent, 0) AS percent
     FROM simulation_armies a
     JOIN simulation_states s ON s.id = a.state_id
     LEFT JOIN simulation_army_budget_pots p ON p.army_id = a.id
     LEFT JOIN simulation_army_budget_shares sh ON sh.army_id = a.id
     WHERE a.id = ?;`,
    [armyId]
  );
  if (!row || Number(row.is_un_entity) === 1) return null;
  return {
    armyId: Number(row.id),
    name: row.name,
    stateId: Number(row.state_id),
    simulationId: Number(row.simulation_id),
    balance: Number(row.balance) || 0,
    percent: Number(row.percent) || 0
  };
}

async function listStateArmyBudgets(stateId) {
  const rows = await all(
    `SELECT a.id, a.name, COALESCE(p.balance, 0) AS balance, COALESCE(sh.percent, 0) AS percent
     FROM simulation_armies a
     LEFT JOIN simulation_army_budget_pots p ON p.army_id = a.id
     LEFT JOIN simulation_army_budget_shares sh ON sh.army_id = a.id
     WHERE a.state_id = ?
     ORDER BY a.id ASC;`,
    [stateId]
  );
  return rows.map((row) => ({
    armyId: Number(row.id),
    name: row.name,
    balance: Number(row.balance) || 0,
    percent: Number(row.percent) || 0
  }));
}

async function sumStateArmyBalances(stateId) {
  const [row] = await all('SELECT COALESCE(SUM(balance), 0) AS total FROM simulation_army_budget_pots WHERE state_id = ?;', [stateId]);
  return Number(row?.total) || 0;
}

async function listArmyShares(stateId) {
  const rows = await all(
    'SELECT army_id, percent FROM simulation_army_budget_shares WHERE state_id = ? AND percent > 0 ORDER BY army_id ASC;',
    [stateId]
  );
  return rows.map((row) => ({ armyId: Number(row.army_id), percent: Number(row.percent) }));
}

async function saveArmyShares(stateId, shares) {
  for (const { armyId, percent } of shares) {
    await run(
      `INSERT INTO simulation_army_budget_shares (army_id, state_id, percent) VALUES (?, ?, ?)
       ON CONFLICT (army_id) DO UPDATE SET percent = excluded.percent, state_id = excluded.state_id;`,
      [armyId, stateId, percent]
    );
  }
}

async function addToArmyPot(armyId, delta) {
  const value = roundCents(delta);
  if (!value) return;
  await run(
    `INSERT INTO simulation_army_budget_pots (army_id, simulation_id, state_id, balance)
     SELECT a.id, a.simulation_id, a.state_id, ? FROM simulation_armies a WHERE a.id = ?
     ON CONFLICT (army_id) DO UPDATE SET balance = balance + excluded.balance;`,
    [value, armyId]
  );
}

// Rashod vojske u potezu koji je u toku (kao knjiga rashoda drzave, REQ-SW-262).
async function recordArmyLedgerExpense(armyId, category, amount) {
  await run(
    `INSERT INTO simulation_army_turn_expenses (army_id, simulation_id, state_id, turn_number, category, amount)
     SELECT a.id, a.simulation_id, a.state_id, COALESCE(sim.turn_number, 0), ?, ?
     FROM simulation_armies a INNER JOIN simulations sim ON sim.id = a.simulation_id
     WHERE a.id = ?
     ON CONFLICT (army_id, turn_number, category) DO UPDATE SET amount = amount + excluded.amount;`,
    [category, amount, armyId]
  );
}

async function listArmyTurnExpenses(stateId, turnNumber) {
  const rows = await all(
    `SELECT army_id, category, amount FROM simulation_army_turn_expenses
     WHERE state_id = ? AND turn_number = ?;`,
    [stateId, turnNumber]
  );
  return rows.map((row) => ({ armyId: Number(row.army_id), category: row.category, amount: Number(row.amount) || 0 }));
}

// Priliv knjizen vojski u potezu koji je u toku; deducted su odbici doprinosa iz tog priliva (REQ-SW-739).
async function recordArmyIncome(armyId, amount) {
  await run(
    `INSERT INTO simulation_army_turn_incomes (army_id, turn_number, income)
     SELECT a.id, COALESCE(sim.turn_number, 0), ?
     FROM simulation_armies a INNER JOIN simulations sim ON sim.id = a.simulation_id WHERE a.id = ?
     ON CONFLICT (army_id, turn_number) DO UPDATE SET income = income + excluded.income;`,
    [amount, armyId]
  );
}

// owed = dio doprinosa koji vojska tek treba da odbije iz priliva koji stigne kasnije u istom potezu.
async function findArmyTurnIncome(armyId) {
  const [row] = await all(
    `SELECT i.income, i.deducted, i.owed FROM simulation_army_turn_incomes i
     JOIN simulation_armies a ON a.id = i.army_id JOIN simulations sim ON sim.id = a.simulation_id
     WHERE i.army_id = ? AND i.turn_number = COALESCE(sim.turn_number, 0);`,
    [armyId]
  );
  return { income: Number(row?.income) || 0, deducted: Number(row?.deducted) || 0, owed: Number(row?.owed) || 0 };
}

async function recordArmyDeduction(armyId, deducted, owed = 0) {
  await run(
    `INSERT INTO simulation_army_turn_incomes (army_id, turn_number, deducted, owed)
     SELECT a.id, COALESCE(sim.turn_number, 0), ?, ?
     FROM simulation_armies a INNER JOIN simulations sim ON sim.id = a.simulation_id WHERE a.id = ?
     ON CONFLICT (army_id, turn_number) DO UPDATE SET deducted = deducted + excluded.deducted, owed = owed + excluded.owed;`,
    [deducted, owed, armyId]
  );
}

export {
  addToArmyPot,
  findArmyTurnIncome,
  recordArmyDeduction,
  recordArmyIncome,
  findBudgetArmy,
  listArmyShares,
  listArmyTurnExpenses,
  listStateArmyBudgets,
  recordArmyLedgerExpense,
  saveArmyShares,
  sumStateArmyBalances
};

import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from './economyTestHarness.js';
import { MILITARY_EXPENSE_CATEGORIES, buildMilitarySpendingYear } from '../src/models/militarySpendingYearModel.js';
import {
  buildMilitarySpendingRows, describeMilitarySpendingYear, formatCompactMoney, formatGdpShare, resolveShareScale
} from '../../frontend/src/utils/militarySpendingUi.js';

const { getSimulationStatisticsRecord } = await import('../src/services/simulationStatisticsService.js');

const row = (stateId, turn, year, income) => ({ state_id: stateId, state_name: `D${stateId}`, state_color: '#fff', is_confederation: 0, turn_number: turn, year, income });

// Issue #526 (REQ-SW-1100, REQ-SW-1101): samo prethodna godina, procenat od bruto prihoda godine.
test('izdvajanja za vojsku: prethodna godina, iznos i procenat BDP-a', () => {
  const stateRows = [row(1, 0, 2030, 100), row(1, 1, 2030, 300), row(1, 2, 2031, 900), row(2, 0, 2030, null), row(2, 1, 2030, 50)];
  const militaryByTurn = new Map([['1:0', 20], ['1:1', 60], ['1:2', 500], ['2:1', 5]]);
  const spending = buildMilitarySpendingYear({ currentYear: 2031, turnsInYear: 4, stateRows, militaryByTurn });
  assert.equal(spending.year, 2030);
  assert.deepEqual([spending.hasData, spending.turnCount, spending.firstTurn, spending.lastTurn], [true, 2, 0, 1]);
  const [first, second] = spending.states;
  assert.deepEqual([first.amount, first.gdp, first.gdpPercent, first.isPartial], [80, 400, 20, false]);
  assert.deepEqual([second.amount, second.gdp, second.gdpPercent, second.isPartial], [5, 50, 10, true]);
});

test('izdvajanja za vojsku: prva godina partije nema podatke, a potezi prije knjige rashoda nemaju iznos', () => {
  const empty = buildMilitarySpendingYear({ currentYear: 2030, turnsInYear: 4, stateRows: [row(1, 0, 2030, 100)], militaryByTurn: new Map() });
  assert.deepEqual([empty.year, empty.hasData, empty.states.length], [2029, false, 0]);
  const legacy = buildMilitarySpendingYear({
    currentYear: 2031, turnsInYear: 4, stateRows: [row(1, 0, 2030, 100)], militaryByTurn: new Map(), ledgerSince: 3
  });
  assert.deepEqual([legacy.states[0].amount, legacy.states[0].gdpPercent, legacy.states[0].isPartial], [null, null, true]);
  assert.ok(MILITARY_EXPENSE_CATEGORIES.includes('soldier_salary'));
  assert.ok(!MILITARY_EXPENSE_CATEGORIES.includes('factory_investment'));
});

test('statistika simulacije vraca izdvajanja za vojsku zavrsene godine bez godine u toku', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await run('UPDATE simulations SET turn_number = 5, current_year = 2031, current_month = 4, expense_ledger_since_turn = NULL WHERE id = ?;', [simulationId]);
  for (const [turnNumber, year, month] of [[3, 2030, 10], [4, 2031, 1], [5, 2031, 4]]) {
    await run(
      `INSERT INTO simulation_state_turn_stats (simulation_id, state_id, turn_number, year, month, income) VALUES (?, ?, ?, ?, ?, 1000);`,
      [simulationId, severId, turnNumber, year, month]
    );
  }
  const book = (turnNumber, category, amount) => run(
    'INSERT INTO simulation_state_turn_expenses (simulation_id, state_id, turn_number, category, amount) VALUES (?, ?, ?, ?, ?);',
    [simulationId, severId, turnNumber, category, amount]
  );
  await book(3, 'soldier_salary', 150);
  await book(3, 'weapon_procurement', 100);
  await book(3, 'factory_investment', 400);
  await book(4, 'soldier_salary', 999);

  const { militarySpending } = await getSimulationStatisticsRecord(simulationId);
  assert.equal(militarySpending.year, 2030);
  const sever = militarySpending.states.find((state) => state.id === severId);
  assert.deepEqual([sever.amount, sever.gdp, sever.gdpPercent], [250, 1000, 25]);
  assert.equal(militarySpending.turnCount, 1);
});

test('prikaz izdvajanja: milioni i milijarde, procenat i opis godine (REQ-SW-1104)', () => {
  assert.equal(formatCompactMoney(1_250_000_000), `${(1.25).toLocaleString('sr-RS', { minimumFractionDigits: 2 })} mlrd. EUR`);
  assert.match(formatCompactMoney(12_400_000), /^12.4 mil\. EUR$/);
  assert.match(formatCompactMoney(950_000), /EUR$/);
  assert.equal(formatCompactMoney(null), '—');
  assert.match(formatGdpShare(3.456), /^3.5 %$/);
  assert.equal(formatGdpShare(null), '—');
  const rows = buildMilitarySpendingRows({ states: [{ id: 1, name: 'A', amount: 10, gdp: 100, gdpPercent: 10 }, { id: 2, name: 'B', amount: null, gdp: null, gdpPercent: null }] });
  assert.equal(resolveShareScale(rows), 10);
  assert.equal(rows[1].gdpPercent, null);
  assert.match(describeMilitarySpendingYear({ hasData: false }), /prva kalendarska godina/);
  assert.match(describeMilitarySpendingYear({ hasData: true, year: 2030, turnCount: 2, turnsInYear: 4 }), /2 od 4 poteza/);
});

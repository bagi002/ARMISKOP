import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { MILITARY_EXPENSE_CATEGORIES, buildMilitarySpendingByTurn } from '../../src/models/militarySpendingSeriesModel.js';
import { formatCompactMoney, formatGdpShare } from '../../../frontend/src/utils/militarySpendingUi.js';
import { STATE_METRICS } from '../../../frontend/src/utils/statisticsUi.js';

const { getSimulationStatisticsRecord } = await import('../../src/services/simulationStatisticsService.js');

const row = (stateId, turn, income) => ({ state_id: stateId, turn_number: turn, income });

// REQ-SW-1294: svaki zatvoreni potez nosi izdvajanja i % BDP-a za svojih posljednjih 12 mjeseci (4 poteza).
test('izdvajanja za vojsku: klizna godina po potezu, iznos i procenat BDP-a', () => {
  const stateRows = [1, 2, 3, 4, 5].map((turn) => row(1, turn, 1000));
  const militaryByTurn = new Map([['1:1', 100], ['1:2', 100], ['1:3', 100], ['1:4', 100], ['1:5', 300]]);
  const byTurn = buildMilitarySpendingByTurn(stateRows, militaryByTurn, { turnsPerYear: 4 });
  [1, 2, 3].forEach((turn) => assert.deepEqual(byTurn.get(`1:${turn}`), { militarySpendingYear: null, militaryGdpShare: null }));
  assert.deepEqual(byTurn.get('1:4'), { militarySpendingYear: 400, militaryGdpShare: 10 });
  assert.deepEqual(byTurn.get('1:5'), { militarySpendingYear: 600, militaryGdpShare: 15 });
});

test('izdvajanja za vojsku: prozor prije knjige rashoda ili bez prihoda nema vrijednost', () => {
  const rows = [row(1, 1, 1000), row(1, 2, 1000), row(1, 3, 1000), row(1, 4, 1000), row(2, 1, 50), row(2, 2, null), row(2, 3, 50), row(2, 4, 50)];
  const byTurn = buildMilitarySpendingByTurn(rows, new Map([['1:4', 80]]), { turnsPerYear: 4, ledgerSince: 2 });
  assert.equal(byTurn.get('1:4').militarySpendingYear, null, 'potez 1 je prije knjige rashoda');
  assert.equal(byTurn.get('2:4').militaryGdpShare, null, 'potez 2 nema prihod');
  const zero = buildMilitarySpendingByTurn([row(3, 1, 0), row(3, 2, 0), row(3, 3, 0), row(3, 4, 0)], new Map(), { turnsPerYear: 4 });
  assert.deepEqual(zero.get('3:4'), { militarySpendingYear: 0, militaryGdpShare: null });
  assert.ok(MILITARY_EXPENSE_CATEGORIES.includes('soldier_salary'));
  assert.ok(!MILITARY_EXPENSE_CATEGORIES.includes('factory_investment'));
});

test('statistika simulacije vraća izdvajanja za vojsku u istoriji države, bez poteza u toku', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await run('UPDATE simulations SET turn_number = 6, current_year = 2031, current_month = 7, expense_ledger_since_turn = NULL WHERE id = ?;', [simulationId]);
  for (const [turnNumber, year, month] of [[1, 2030, 4], [2, 2030, 7], [3, 2030, 10], [4, 2031, 1], [5, 2031, 4]]) {
    await run(
      'INSERT INTO simulation_state_turn_stats (simulation_id, state_id, turn_number, year, month, income) VALUES (?, ?, ?, ?, ?, 1000);',
      [simulationId, severId, turnNumber, year, month]
    );
  }
  const book = (turnNumber, category, amount) => run(
    'INSERT INTO simulation_state_turn_expenses (simulation_id, state_id, turn_number, category, amount) VALUES (?, ?, ?, ?, ?);',
    [simulationId, severId, turnNumber, category, amount]
  );
  for (const turnNumber of [1, 2, 3, 4]) await book(turnNumber, 'soldier_salary', 100);
  await book(2, 'factory_investment', 400);
  await book(5, 'weapon_procurement', 300);
  await book(6, 'soldier_salary', 9999);

  const record = await getSimulationStatisticsRecord(simulationId);
  assert.equal('militarySpending' in record, false, 'nema posebnog bloka; izdvajanja su u seriji države');
  const series = record.states.find((state) => state.id === severId).series;
  const at = (turn) => series.find((point) => point.turnNumber === turn);
  assert.equal(at(3).militarySpendingYear, null);
  assert.deepEqual([at(4).militarySpendingYear, at(4).militaryGdpShare], [400, 10]);
  assert.deepEqual([at(5).militarySpendingYear, at(5).militaryGdpShare], [600, 15]);
  assert.equal(at(6), undefined);
});

test('izdvajanja za vojsku su dva pokazatelja grupe Vojska sa formatom miliona i procenta', () => {
  const share = STATE_METRICS.find((metric) => metric.key === 'militaryGdpShare');
  const amount = STATE_METRICS.find((metric) => metric.key === 'militarySpendingYear');
  assert.deepEqual([share.group, amount.group], ['military', 'military']);
  assert.match(share.format(3.456), /^3.5 %$/);
  assert.match(amount.format(12_400_000), /^12.4 mil\. EUR$/);
  assert.equal(formatCompactMoney(1_250_000_000), `${(1.25).toLocaleString('sr-RS', { minimumFractionDigits: 2 })} mlrd. EUR`);
  assert.match(formatCompactMoney(950_000), /EUR$/);
  assert.equal(formatCompactMoney(null), '—');
  assert.equal(formatGdpShare(null), '—');
});

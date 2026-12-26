import assert from 'node:assert/strict';
import test from 'node:test';
import { EXPENSE_LABELS, INCOME_LABELS, buildCashReport, buildSpentRows, roundToTotal } from '../../../shared/turnReport/cashReport.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

// REQ-SW-1382 (Issue #880): izvještaj poteza zatvara račun kase do posljednjeg EUR.
const { executeSimulationNextTurnRecord } = await import('../../src/services/simulationNextTurnService.js');
const { captureTurnBaseline, completeTurnReports } = await import('../../src/services/turnReport/turnReportCapture.js');
const { getTurnReport } = await import('../../src/services/turnReport/turnReportService.js');

const sumOf = (rows) => rows.reduce((sum, row) => sum + row.amount, 0);

async function createPlayedGame() {
  const simulationId = await createEconomySimulation({ s0: ['Alfagrad', 'Betagrad'], s1: ['Gamagrad'] });
  const { lastID: playerId } = await run('INSERT INTO simulation_players (simulation_id, name, color, seat_order) VALUES (?, ?, ?, 0);', [simulationId, 'Igrač', '#446688']);
  const north = await stateIdByName(simulationId, 'Sever');
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [playerId, north]);
  await setStateBudget(north, 500000);
  return { simulationId, playerId: Number(playerId), north, south: await stateIdByName(simulationId, 'Jug') };
}

const nextTurn = async (simulationId) => {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  await executeSimulationNextTurnRecord(simulationId, { expectedTurnNumber: Number(row.turn_number), battleRounds: [] });
};
const budgetOf = async (stateId) => Math.round((await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]))[0].starting_budget);

test('zbir stavki je jednak stvarnoj promjeni kase kroz više poteza', async () => {
  const game = await createPlayedGame();
  assert.equal(await getTurnReport(game.simulationId, game.playerId), null, 'prije prvog poteza izvještaja nema');
  for (let turn = 1; turn <= 3; turn += 1) {
    const before = await budgetOf(game.north);
    await nextTurn(game.simulationId);
    const report = await getTurnReport(game.simulationId, game.playerId);
    const [state] = report.states;
    assert.equal(report.turnNumber, turn);
    assert.equal(report.isCurrent, true);
    assert.deepEqual([state.id, state.cash.before, state.cash.after], [game.north, before, await budgetOf(game.north)]);
    assert.equal(sumOf(state.cash.rows), state.cash.change);
    assert.equal(state.cash.change, state.cash.after - state.cash.before);
    assert.ok(state.cash.rows.length > 0 && Number.isInteger(state.cash.announcedAfter));
    assert.ok(state.metrics.before.territory > 0 && state.metrics.after.territory > 0);
    assert.equal(report.chronicle.turnNumber, turn);
  }
  const rows = await all('SELECT DISTINCT turn_number, state_id FROM simulation_turn_reports WHERE simulation_id = ?;', [game.simulationId]);
  assert.deepEqual(rows.map((row) => [Number(row.turn_number), Number(row.state_id)]), [[3, game.north]], 'čuva se samo posljednji, i samo za države igrača');
});

test('trošak bez knjige ide u „Ostalo“, a potrošeno i propalo se navode po imenu', async () => {
  const game = await createPlayedGame();
  await run("INSERT INTO simulation_state_turn_expenses (simulation_id, state_id, turn_number, category, amount) VALUES (?, ?, 0, 'factory_investment', 12000);", [game.simulationId, game.north]);
  const decision = await run(
    `INSERT INTO simulation_pending_decisions (simulation_id, state_id, post, option_key, kind, summary, created_turn, expires_turn)
     VALUES (?, ?, 'premier', 'test', 'test_kind', 'Povećaj porez', 0, 0);`, [game.simulationId, game.north]);
  const offer = await run(
    `INSERT INTO simulation_treaty_offers (simulation_id, kind, from_state_id, to_state_id, terms_json, created_turn, deadline_turn)
     VALUES (?, 'non_aggression', ?, ?, '{}', 0, 9);`, [game.simulationId, game.south, game.north]);
  await captureTurnBaseline(game.simulationId);
  await run('UPDATE simulations SET turn_number = 1 WHERE id = ?;', [game.simulationId]);
  await run("INSERT INTO simulation_state_turn_incomes (simulation_id, state_id, turn_number, category, amount) VALUES (?, ?, 0, 'city_tax', 9000.4);", [game.simulationId, game.north]);
  await run("INSERT INTO simulation_state_turn_expenses (simulation_id, state_id, turn_number, category, amount) VALUES (?, ?, 1, 'weapon_procurement', 2500);", [game.simulationId, game.north]);
  await run('UPDATE simulation_states SET starting_budget = 500000 + 9000.4 - 2500 - 700 WHERE id = ?;', [game.north]);
  await run("UPDATE simulation_pending_decisions SET status = 'expired' WHERE id = ?;", [decision.lastID]);
  await completeTurnReports(game.simulationId);
  const { states: [state], chronicle } = await getTurnReport(game.simulationId, game.playerId);
  const actual = Object.fromEntries(state.cash.rows.filter((row) => row.amount !== 0).map((row) => [row.label, row.amount]));
  assert.deepEqual(actual, { 'Porez gradova': 9000, 'Rate ugovora o nabavci': -2500, Ostalo: -700 });
  assert.equal(state.cash.change, 5800);
  assert.deepEqual(state.spent, [{ category: 'factory_investment', label: 'Fabrike', amount: 12000 }]);
  assert.deepEqual(state.expired.map((item) => item.title), ['Povećaj porez'], 'ponuda koja još traje nije propala');
  assert.equal(chronicle, null, 'bez izdanja izvještaj i dalje ima novac i zahtjeve');
  assert.ok(offer.lastID > 0);
});

test('država koje više nema dobija izvještaj bez kase', async () => {
  const game = await createPlayedGame();
  await captureTurnBaseline(game.simulationId);
  await run('UPDATE simulations SET turn_number = 1 WHERE id = ?;', [game.simulationId]);
  await run('UPDATE simulation_states SET absorbed_into_state_id = ? WHERE id = ?;', [game.south, game.north]);
  await completeTurnReports(game.simulationId);
  const { states: [state] } = await getTurnReport(game.simulationId, game.playerId);
  assert.deepEqual([state.isGone, state.cash, state.name], [true, null, 'Sever']);
});

test('zaokruživanje ne kvari zbir, a potez bez promjene ima prazan spisak', () => {
  assert.deepEqual(roundToTotal([1.4, 1.4, -0.8], 2), [2, 1, -1]);
  const calm = buildCashReport({ budgetBefore: 100, budgetAfter: 100, ledgerBefore: {}, ledgerAfter: {}, announced: null });
  assert.deepEqual([calm.change, calm.rows, calm.announcedAfter], [0, [], null]);
  const income = Object.fromEntries(Array.from({ length: 9 }, (_, index) => [`stavka_${index}`, 10.37 + index / 7]));
  const total = Object.values(income).reduce((sum, value) => sum + value, 0);
  const cash = buildCashReport({ budgetBefore: 50.5, budgetAfter: 50.5 + total, ledgerBefore: {}, ledgerAfter: { income }, announced: null });
  assert.equal(sumOf(cash.rows), cash.change);
  assert.ok(!cash.rows.some((row) => row.key === 'other'), 'razlika od zaokruživanja nije stavka');
  assert.deepEqual(buildSpentRows({ factory_investment: 10.2, un_tax: 0 }), [{ category: 'factory_investment', label: 'Fabrike', amount: 10 }]);
});

test('svaka vrsta prihoda i rashoda iz knjige ima čitljiv naziv', () => {
  assert.deepEqual(Object.values(STATE_INCOME).filter((key) => !INCOME_LABELS[key]), []);
  assert.deepEqual(Object.values(STATE_EXPENSE).filter((key) => !EXPENSE_LABELS[key]), []);
});

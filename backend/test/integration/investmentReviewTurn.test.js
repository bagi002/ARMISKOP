import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// REQ-SW-1665..1669 (Issue #1184): godišnji pregled ulaganja na pravoj bazi.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-investment-')), 'ulaganja.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyPremierTurns } = await import('../../src/services/premier/premierTurnService.js');
const { applyInvestmentReviews } = await import('../../src/services/premier/investment/investmentReviewService.js');
const { getAnnualReportRecord } = await import('../../src/services/premier/investment/investmentReportService.js');
const { listInvestmentReviews } = await import('../../src/repositories/premier/investmentReviewRepository.js');
const { investmentTasks } = await import('../../src/services/turnTasks/investmentTasks.js');
const { closeCycle, buildPromises } = await import('../../src/services/premier/offers/offerOutcomeService.js');
const { loadCabinetCandidatePool } = await import('../../src/services/government/cabinetCandidateService.js');
const { withWorkValues } = await import('../../src/services/government/candidateWorkValueService.js');

await initializeDatabase();
const game = await createSimulationFromTemplate({
  mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s5: 0 }
});
const id = Number(game.id);
const greece = Number(game.states.find((state) => state.name === 'Kraljevina Grčka').id);
const setDate = (turn, year) => run('UPDATE simulations SET turn_number = ?, current_year = ? WHERE id = ?;', [turn, year, id]);
const countRows = async () => Number((await all('SELECT COUNT(*) AS total FROM simulation_investment_reviews;'))[0].total);

test('jedan pregled po drzavi i godini, ponovljiva dopuna seme i izvjestaj obicnim rijecima', async () => {
  await applyPremierTurns(id, 'before');
  const [{ current_year: year }] = await all('SELECT current_year FROM simulations WHERE id = ?;', [id]);
  await applyInvestmentReviews(id);
  const first = await countRows();
  assert.ok(first > 0);
  await initializeDatabase();
  await applyInvestmentReviews(id);
  assert.equal(await countRows(), first, 'ista godina se ne upisuje dva puta');

  await setDate(4, Number(year) + 1);
  await applyInvestmentReviews(id);
  assert.equal(await countRows(), first * 2);
  const history = await listInvestmentReviews(greece);
  assert.equal(history.length, 2);
  assert.ok(history.every((entry) => Number.isFinite(entry.value) && entry.value >= 0 && entry.developmentMoney >= 0));

  const report = await getAnnualReportRecord(id, greece);
  assert.equal(report.years.length, 2);
  assert.match(report.latest.summary, /^(Od posljednjeg uloženog EUR vrati se \d+,\d\d EUR|Cijeli godišnji prihod nema se u šta uložiti: posljednji EUR ne vraća ništa)\.$/);
  assert.match(report.latest.trend, /\.$/);
});

test('upozorenje stize u spisak samo dok je novo i ne ponavlja se bez promjene', async () => {
  await run('UPDATE simulation_investment_reviews SET is_new = 1, warning_json = ? WHERE state_id = ?;', [
    JSON.stringify({ triggers: ['few_offers'], reasons: [{ key: 'schooling', text: 'Fali više inženjera.', target: 'schooling' }] }), greece
  ]);
  const tasks = await investmentTasks({ states: [{ id: greece }], turnNumber: 4 });
  assert.equal(tasks.length, 1);
  assert.deepEqual(tasks[0].target, { type: 'schooling', id: greece });
  assert.equal((await investmentTasks({ states: [{ id: greece }], turnNumber: 8 })).length, 0);
  await run('UPDATE simulation_investment_reviews SET is_new = 0 WHERE state_id = ?;', [greece]);
  assert.equal((await investmentTasks({ states: [{ id: greece }], turnNumber: 4 })).length, 0);
});

test('kandidat za vladu nosi vrijednost sadasnjeg mjesta', async () => {
  const pool = await loadCabinetCandidatePool(id, greece);
  const engineers = await withWorkValues(id, pool.candidates);
  assert.ok(engineers.every((engineer) => (engineer.factoryId === null ? !(engineer.workValue > 0) : engineer.workValue >= 0)));
  assert.ok(!engineers.some((engineer) => engineer.factoryId !== null) || engineers.some((engineer) => engineer.workValue > 0));
});

test('istrazivanje se mjeri po poenima tek poslije vise godina (REQ-SW-1527)', () => {
  const ministers = { education: 7, research: 7 };
  const offers = { education: { spend: [0, 100], value: [0, 5], steps: [{ cost: 100, value: 5, gain: 0, research: 12 }] } };
  const input = (previous, turnNumber) => buildPromises(offers, { education: 100 }, { education: 1, research: 4 }, ministers, { previous, turnNumber });
  const first = input(null, 0);
  assert.deepEqual(first.research, { gain: 12, from: 4, engineerId: 7, madeTurn: 0 });
  const previous = (turnNumber) => ({ turnNumber, forecast: { cycleTurns: 4 }, decision: { promises: first } });
  assert.equal(input(previous(0), 4).research, first.research);
  assert.equal(closeCycle(previous(4), { research: 10 }, 8).filter((entry) => entry.budgetKey === 'research').length, 0);
  assert.deepEqual(closeCycle(previous(8), { research: 10 }, 12).find((entry) => entry.budgetKey === 'research'),
    { budgetKey: 'research', engineerId: 7, promised: 12, achieved: 6 });
  assert.equal(input(previous(8), 12).research.madeTurn, 12);
});

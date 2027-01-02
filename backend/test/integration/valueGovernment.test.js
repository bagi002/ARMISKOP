import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// REQ-SW-1521..1530 (Issue #1163): budzet vlade po vrijednosti ponuda na pravoj bazi.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-value-gov-')), 'vlada.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyPremierTurns } = await import('../../src/services/premier/premierTurnService.js');
const { loadPremierWorld } = await import('../../src/services/premier/premierWorldService.js');
const { loadNeighborReport } = await import('../../src/services/premier/offers/neighborReportService.js');
const { loadLastAppliedBudgetCycle } = await import('../../src/repositories/premier/budgetCycleRepository.js');
const { loadBudgetDecision, markAidPaid } = await import('../../src/repositories/premier/budgetDecisionRepository.js');
const { insertOfferOutcome, loadOfferOutcomes } = await import('../../src/repositories/premier/offerOutcomeRepository.js');
const { closeCycle } = await import('../../src/services/premier/offers/offerOutcomeService.js');
const { planApprovedAid } = await import('../../src/services/foreign/approvedAidService.js');
const { loadCapitalNeed, resolveFreeForeign } = await import('../../src/services/finance/capitalNeedService.js');
const { loadPotBalances } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { withPhaseCache } = await import('../../src/repositories/cache/phaseCache.js');

await initializeDatabase();
const game = await createSimulationFromTemplate({
  mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s5: 0 }
});
const id = Number(game.id);
const stateOf = (name) => Number(game.states.find((state) => state.name === name).id);
const [greece, albania, yugoslavia, croatia] = ['Kraljevina Grčka', 'NR Albanija', 'FNR Jugoslavija', 'NR Hrvatska'].map(stateOf);
const setTurn = (turn) => run('UPDATE simulations SET turn_number = ? WHERE id = ?;', [turn, id]);
const setRelation = async (left, right, value) => {
  const [a, b] = [Math.min(left, right), Math.max(left, right)];
  await run('DELETE FROM simulation_relations WHERE simulation_id = ? AND state_a_id = ? AND state_b_id = ?;', [id, a, b]);
  await run('INSERT INTO simulation_relations (simulation_id, state_a_id, state_b_id, value) VALUES (?, ?, ?, ?);', [id, a, b, value]);
};
const totalCash = async (stateId) => Object.values(await loadPotBalances(stateId)).reduce((sum, value) => sum + value, 0);

test('prvi budzet: odluka nosi odobreno, rezervu, obecanja i cilj odbrane, a procenti su 100', async () => {
  const before = await totalCash(greece);
  await applyPremierTurns(id, 'before');
  const cycle = await loadLastAppliedBudgetCycle(greece);
  assert.equal(Object.values(cycle.decision.shares).reduce((sum, value) => sum + value, 0), 100);
  ['approved', 'reserve', 'promises', 'aid', 'capital', 'defense'].forEach((key) => assert.notEqual(cycle.decision[key], undefined, key));
  assert.ok(cycle.proposals.every((line) => line.requested >= line.approved && line.trust === 1));
  assert.ok(cycle.decision.notes.some((note) => note.startsWith('Spoljni poslovi:')));
  assert.ok(Array.isArray(cycle.signature.threat.neighbors));
  assert.ok(Math.abs((await totalCash(greece)) - before) < 1, 'prenos izmedju kasa ne stvara i ne trosi novac');
  assert.ok((await loadLastAppliedBudgetCycle(yugoslavia)).decision.approved, 'savezna vlada radi po istom pravilu');
});

test('losi odnosi dizu ponudu odbrane, a konfederacija je za susjeda jedna drzava', async () => {
  const world = async () => loadNeighborReport(await loadPremierWorld(id, albania), 0);
  await setRelation(albania, yugoslavia, 60);
  const calm = await world();
  await setRelation(albania, yugoslavia, -70);
  const hostile = await world();
  assert.ok(hostile.neighbors.some((entry) => entry.id === yugoslavia));
  assert.ok(!hostile.neighbors.some((entry) => entry.id === croatia), 'republike se ne broje posebno');
  const view = (report) => report.neighbors.find((entry) => entry.id === yugoslavia);
  assert.ok(view(hostile).baseTension > view(calm).baseTension);
  const rivalry = (report) => report.rivals.find((entry) => entry.id === yugoslavia).rivalry;
  assert.ok(rivalry(hostile) > 0.9 && rivalry(calm) < 0.1);
});

test('odluka vazi za ostale ministre samo dok premijer vodi budzet; stara partija radi kao ranije', async () => {
  assert.equal((await loadBudgetDecision(greece)).turnNumber, 0);
  await run("UPDATE simulation_mandates SET enabled = 0 WHERE state_id = ? AND option_key = 'premier.budget';", [greece]);
  const [mandate] = await all("SELECT COUNT(*) AS total FROM simulation_mandates WHERE state_id = ? AND option_key = 'premier.budget';", [greece]);
  if (Number(mandate.total) > 0) assert.equal(await loadBudgetDecision(greece), null);
  await run("UPDATE simulation_mandates SET enabled = 1 WHERE state_id = ? AND option_key = 'premier.budget';", [greece]);
  const cycle = await loadLastAppliedBudgetCycle(albania);
  await run('UPDATE simulation_budget_cycles SET decision_json = ? WHERE id = ?;', [JSON.stringify({ shares: cycle.decision.shares, notes: [] }), cycle.id]);
  assert.equal(await loadBudgetDecision(albania), null);
  assert.equal(await loadCapitalNeed(albania), 0);
  await setTurn(4);
  await applyPremierTurns(id, 'before');
  const next = await loadBudgetDecision(albania);
  assert.equal(next.turnNumber, 4, 'postojeca partija prelazi na novo pravilo od sljedeceg budzeta');
});

test('pomoc iz budzeta se daje jednom, redom i tek kad je ima u kasi', async () => {
  const decision = { cycleId: (await loadLastAppliedBudgetCycle(greece)).id, reserve: 1_000, aid: [{ targetId: albania, amount: 5_000 }, { targetId: yugoslavia, amount: 9_000 }] };
  await run('UPDATE simulation_budget_cycles SET decision_json = json_set(decision_json, \'$.aid\', json(?)) WHERE id = ?;', [JSON.stringify(decision.aid), decision.cycleId]);
  const world = await loadPremierWorld(id, greece);
  const plan = planApprovedAid(world, { foreignBalance: 12_000, foreignMandatory: 2_000 }, decision);
  assert.deepEqual(plan.actions.map((action) => [action.target.stateId, action.amount]), [[albania, 5_000]]);
  assert.match(plan.notes[0], /čeka/);
  await markAidPaid(decision.cycleId, albania);
  const after = await withPhaseCache(() => loadBudgetDecision(greece));
  assert.equal(after.aid[0].paid, true);
  assert.equal(after.aid[1].paid, undefined);
  assert.equal(resolveFreeForeign({ foreignBalance: 12_000 }, { ...after, reserve: 1_000 }), 2_000, 'pomoc i rezerva nisu slobodan novac');
});

test('pamcenje: zatvoren ciklus se pamti po ministru, a novi ministar pocinje ispocetka', async () => {
  const previous = { turnNumber: 4, forecast: { cycleTurns: 4 }, decision: { promises: { industry: { gain: 100, from: 1_000, engineerId: 7 } } } };
  assert.deepEqual(closeCycle(previous, { industry: 1_040 }, 8), [{ budgetKey: 'industry', engineerId: 7, promised: 100, achieved: 40 }]);
  assert.equal(closeCycle(previous, { industry: 1_040 }, 6)[0].promised, 50, 'vanredni budzet trazi srazmjeran dio');
  assert.deepEqual(closeCycle(null, {}, 8), []);
  for (let turn = 0; turn < 12; turn += 1) {
    await insertOfferOutcome({ simulationId: id, stateId: croatia, budgetKey: 'industry', engineerId: 7, turnNumber: turn, promised: 10, achieved: turn });
  }
  const kept = (await loadOfferOutcomes(croatia, { industry: 7 })).get('industry');
  assert.equal(kept.length, 8);
  assert.equal(kept.at(-1).achieved, 11);
  assert.equal((await loadOfferOutcomes(croatia, { industry: 8 })).get('industry'), undefined);
});

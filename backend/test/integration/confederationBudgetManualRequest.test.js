import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Issue #345/#351: rucna budzetska preporuka KF i procenat ispunjenja (REQ-SW-874..878, REQ-SW-1498) na pravoj bazi.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-budget-manual-')), 'bm.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { saveMemberStance } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { saveBudgetShares, loadBudgetShares } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { sendManualBudgetRequestRecord } = await import('../../src/services/confederation/budgetRequestManualService.js');
const { getConfederationBudgetRequestsRecord, getMemberBudgetRecommendationRecord } = await import('../../src/services/confederation/budgetRequestRecordService.js');
const { checkBudgetRequestCompliance } = await import('../../src/services/confederation/budgetRequestComplianceService.js');
const { recordStateExpense } = await import('../../src/repositories/simulationStateExpenseRepository.js');

await initializeDatabase();

const eventsOf = (id, stateId) => all(
  "SELECT kind, relation_delta FROM simulation_relation_events WHERE simulation_id = ? AND state_a_id = ? AND kind LIKE 'confederation_budget_request%' ORDER BY id;",
  [id, stateId]
);

test('igrac KF rucno salje preporuku; ocjena samo biljezi koliko je republika ispunjava, bez odnosa (#351, #1120)', async () => {
  const { id, states } = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const byName = (name) => states.find((state) => state.name === name).id;
  const federation = byName('FNR Jugoslavija');
  const loyal = byName('NR Crna Gora');
  const lazy = byName('NR Makedonija');
  await run('UPDATE simulation_confederation_members SET contribution_percent = 50 WHERE simulation_id = ? AND member_state_id IN (?, ?);', [id, loyal, lazy]);
  await run("UPDATE simulation_confederation_members SET university_control = 'autonomous' WHERE simulation_id = ? AND member_state_id = ?;", [id, loyal]);
  await saveMemberStance(id, lazy, { powerBias: -40, independenceDesire: 90 });
  const base = { military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15 };
  for (const stateId of [loyal, lazy]) await saveBudgetShares(stateId, base);

  const record = await getConfederationBudgetRequestsRecord(id, federation);
  const loyalRow = record.members.find((member) => member.stateId === loyal);
  assert.ok(loyalRow.recommendedPots.includes('education'), 'autonomni univerziteti: preporuka i za obrazovanje');
  assert.equal(loyalRow.blockedReason, null);
  assert.equal(loyalRow.missStreak, undefined);

  const sent = await sendManualBudgetRequestRecord(id, federation, { memberStateId: loyal, pots: ['infrastructure', 'industry', 'education'] });
  assert.match(sent.message, /Preporuka KF FNR Jugoslavija republici NR Crna Gora/);
  const latest = sent.members.find((member) => member.stateId === loyal).latest;
  assert.equal(latest.status, 'confirmed');
  assert.equal(latest.manual, true);
  assert.ok(latest.rows.find((row) => row.key === 'education').delta > 0);
  assert.equal(latest.factors.education, Math.round((1 + loyalRow.education.boost * 0.5) * 100) / 100);
  assert.equal(latest.checkTurn, 4, 'provjera poslije ciklusa budžeta republike (4 poteza)');
  await assert.rejects(sendManualBudgetRequestRecord(id, federation, { memberStateId: loyal, pots: ['industry'] }), /ve[cć] dobila preporuku/);
  await assert.rejects(sendManualBudgetRequestRecord(id, federation, { memberStateId: loyal, pots: [] }), /bar jednu kasu/);
  await sendManualBudgetRequestRecord(id, federation, { memberStateId: lazy, pots: ['infrastructure', 'industry'] });

  assert.equal((await checkBudgetRequestCompliance(id, 2)).size, 0);
  await saveBudgetShares(loyal, { ...base, military: 27, infrastructure: 19, industry: 22, education: 17 });
  await saveBudgetShares(lazy, { ...base, infrastructure: 14, military: 36 });
  await run('UPDATE simulations SET turn_number = 4 WHERE id = ?;', [id]);
  const texts = (await checkBudgetRequestCompliance(id, 4)).get(federation);
  assert.equal(texts.length, 2);
  assert.match(texts.join(' '), /NR Crna Gora ispunjava [1-9]\d*% budžetske preporuke KF: infrastruktura 15% → 19%/);
  assert.match(texts.join(' '), /NR Makedonija ispunjava 0% budžetske preporuke KF/);
  assert.doesNotMatch(texts.join(' '), /odnos/);
  assert.equal((await eventsOf(id, loyal)).length + (await eventsOf(id, lazy)).length, 0, 'bez događaja odnosa');
  assert.equal((await checkBudgetRequestCompliance(id, 5)).size, 0, 'provjera se radi jednom');

  const after = await getConfederationBudgetRequestsRecord(id, federation);
  assert.equal(after.members.find((member) => member.stateId === lazy).latest.fulfilment.percent, 0);
  assert.deepEqual(await loadBudgetShares(lazy), { ...base, infrastructure: 14, military: 36 }, 'provjera ne mijenja budžet republike');
});

test('zadati udjeli budzeta, smjernica i stvarno ulaganje po kasama (REQ-SW-1344, #851)', async () => {
  const { id, states } = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const byName = (name) => states.find((state) => state.name === name).id;
  const federation = byName('FNR Jugoslavija');
  const member = byName('NR Slovenija');
  await run('UPDATE simulation_confederation_members SET contribution_percent = 50 WHERE simulation_id = ? AND member_state_id = ?;', [id, member]);
  await saveBudgetShares(member, { military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15 });
  await recordStateExpense(member, 'infrastructure_investment', 500);
  await recordStateExpense(member, 'factory_investment', 300);
  await recordStateExpense(member, 'army_upkeep', 200);

  const before = await getConfederationBudgetRequestsRecord(id, federation);
  const row = before.members.find((entry) => entry.stateId === member);
  assert.equal(row.spending.total, 1000);
  assert.equal(row.spending.byPot.infrastructure, 500);
  assert.equal(row.spending.byPot.industry, 300);
  assert.equal(row.spending.byPot.military, 200);
  assert.deepEqual([row.spending.shares.infrastructure, row.spending.shares.industry, row.spending.shares.military], [50, 30, 20]);
  assert.ok(row.rules && typeof row.rules.universityControl === 'string');

  await assert.rejects(
    sendManualBudgetRequestRecord(id, federation, {
      memberStateId: member, pots: ['infrastructure'],
      targetShares: { military: 30, education: 20, industry: 20, infrastructure: 20, foreign: 20 }
    }),
    /Zbir procenata mora biti 100/
  );
  await assert.rejects(
    sendManualBudgetRequestRecord(id, federation, {
      memberStateId: member, pots: ['infrastructure'], note: 'x'.repeat(281)
    }),
    /najvi[sš]e 280/
  );

  const targetShares = { military: 15, education: 20, industry: 25, infrastructure: 30, foreign: 10 };
  const sent = await sendManualBudgetRequestRecord(id, federation, {
    memberStateId: member, pots: ['infrastructure', 'industry', 'education'],
    targetShares, note: 'Pojačati pruge i fabrike.'
  });
  const latest = sent.members.find((entry) => entry.stateId === member).latest;
  assert.equal(latest.customShares, true);
  assert.equal(latest.note, 'Pojačati pruge i fabrike.');
  assert.equal(latest.rows.find((entry) => entry.key === 'infrastructure').recommended, 30);

  const republicView = await getMemberBudgetRecommendationRecord(id, member);
  assert.equal(republicView.recommendation.customShares, true);
  assert.equal(republicView.recommendation.note, 'Pojačati pruge i fabrike.');
});

test('slanje istovjetne preporuke svim spremnim republikama preskace blokirane (#856)', async () => {
  const { id, states } = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const byName = (name) => states.find((state) => state.name === name).id;
  const federation = byName('FNR Jugoslavija');
  const first = byName('NR Crna Gora');
  const second = byName('NR Makedonija');
  const highContribution = byName('NR Slovenija');
  await run('UPDATE simulation_confederation_members SET contribution_percent = 50 WHERE simulation_id = ? AND member_state_id IN (?, ?);', [id, first, second]);
  await run('UPDATE simulation_confederation_members SET contribution_percent = 90 WHERE simulation_id = ? AND member_state_id = ?;', [id, highContribution]);
  await run('UPDATE simulation_confederation_members SET contribution_percent = 90 WHERE simulation_id = ? AND member_state_id NOT IN (?, ?, ?);', [id, first, second, highContribution]);
  const base = { military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15 };
  for (const stateId of [first, second, highContribution]) await saveBudgetShares(stateId, base);

  await sendManualBudgetRequestRecord(id, federation, { memberStateId: first, pots: ['infrastructure'] });
  const sharedShares = { military: 20, education: 20, industry: 25, infrastructure: 25, foreign: 10 };
  const bulk = await sendManualBudgetRequestRecord(id, federation, {
    sendToAll: true,
    pots: ['infrastructure', 'industry'],
    targetShares: sharedShares,
    note: 'Zajednički plan za sve republike.'
  });
  assert.equal(bulk.sentCount, 1);
  assert.ok(bulk.skippedCount >= 2);
  assert.ok(bulk.skipped.some((entry) => entry.stateId === first));
  assert.ok(bulk.skipped.some((entry) => entry.stateId === highContribution));
  assert.match(bulk.message, /NR Makedonija/);
  const secondLatest = bulk.members.find((entry) => entry.stateId === second).latest;
  assert.equal(secondLatest.customShares, true);
  assert.equal(secondLatest.note, 'Zajednički plan za sve republike.');
  assert.equal(secondLatest.rows.find((entry) => entry.key === 'industry').recommended, 25);

  await assert.rejects(
    sendManualBudgetRequestRecord(id, federation, { sendToAll: true, pots: ['infrastructure'] }),
    /Nijedna republika/
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Issue #345: rucni budzetski zahtjev KF, provjera ispunjenja i jace posljedice oglusivanja (REQ-SW-874..878) na pravoj bazi.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-budget-manual-')), 'bm.sqlite');

const { all, initializeDatabase, run } = await import('../src/config/database.js');
const { createSimulationFromTemplate } = await import('../src/services/maps/templateCreationService.js');
const { saveMemberStance } = await import('../src/repositories/confederation/confederationRulesRepository.js');
const { saveBudgetShares, loadBudgetShares } = await import('../src/repositories/simulationStateBudgetPotRepository.js');
const { sendManualBudgetRequestRecord } = await import('../src/services/confederation/budgetRequestManualService.js');
const { getConfederationBudgetRequestsRecord } = await import('../src/services/confederation/budgetRequestRecordService.js');
const { checkBudgetRequestCompliance } = await import('../src/services/confederation/budgetRequestComplianceService.js');

await initializeDatabase();

const eventsOf = (id, stateId) => all(
  "SELECT kind, relation_delta FROM simulation_relation_events WHERE simulation_id = ? AND state_a_id = ? AND kind LIKE 'confederation_budget_request%' ORDER BY id;",
  [id, stateId]
);

test('igrac KF rucno salje zahtjev; provjera ispunjenja i niz oglusivanja mijenjaju odnos', async () => {
  const { id, states } = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const byName = (name) => states.find((state) => state.name === name).id;
  const federation = byName('FNR Jugoslavija');
  const loyal = byName('NR Crna Gora');
  const lazy = byName('NR Makedonija');
  const separatist = byName('NR Slovenija');
  await run('UPDATE simulation_confederation_members SET contribution_percent = 50 WHERE simulation_id = ? AND member_state_id IN (?, ?, ?);', [id, loyal, lazy, separatist]);
  await run("UPDATE simulation_confederation_members SET university_control = 'autonomous' WHERE simulation_id = ? AND member_state_id = ?;", [id, loyal]);
  await saveMemberStance(id, loyal, { powerBias: 30, independenceDesire: 5 });
  await saveMemberStance(id, lazy, { powerBias: 30, independenceDesire: 5 });
  await saveMemberStance(id, separatist, { powerBias: -40, independenceDesire: 90 });
  const base = { military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15 };
  for (const stateId of [loyal, lazy, separatist]) await saveBudgetShares(stateId, base);

  const record = await getConfederationBudgetRequestsRecord(id, federation);
  const loyalRow = record.members.find((member) => member.stateId === loyal);
  assert.ok(loyalRow.recommendedPots.includes('education'), 'autonomni univerziteti: preporuka i za obrazovanje');
  assert.equal(loyalRow.blockedReason, null);

  const sent = await sendManualBudgetRequestRecord(id, federation, { memberStateId: loyal, pots: ['infrastructure', 'industry', 'education'] });
  assert.match(sent.message, /obrazovanje i univerzitete/);
  const latest = sent.members.find((member) => member.stateId === loyal).latest;
  assert.equal(latest.status, 'confirmed');
  assert.equal(latest.manual, true);
  assert.equal(latest.factors.education, Math.round((1 + loyalRow.education.boost * 0.5) * 100) / 100);
  assert.ok(loyalRow.education.boost >= 0.6, 'autonomija: pojacanje bar 0.6 (+0.2 bez univerziteta)');
  assert.equal(latest.checkTurn, 4, 'provjera poslije ciklusa budzeta republike (4 poteza)');
  await assert.rejects(sendManualBudgetRequestRecord(id, federation, { memberStateId: loyal, pots: ['industry'] }), /vec dobila zahtjev/);
  await assert.rejects(sendManualBudgetRequestRecord(id, federation, { memberStateId: loyal, pots: [] }), /bar jednu kasu/);

  await sendManualBudgetRequestRecord(id, federation, { memberStateId: lazy, pots: ['infrastructure', 'industry'] });
  await sendManualBudgetRequestRecord(id, federation, { memberStateId: separatist, pots: ['infrastructure'] });
  assert.deepEqual((await eventsOf(id, separatist)).map((row) => Number(row.relation_delta)), [-3]);

  // Prije poteza provjere nema posljedice; poslije: lojalna podigla kase, lijena nije.
  assert.equal((await checkBudgetRequestCompliance(id, 2)).size, 0);
  await saveBudgetShares(loyal, { ...base, military: 27, infrastructure: 19, industry: 22, education: 17 });
  await saveBudgetShares(lazy, { ...base, infrastructure: 14, military: 36 });
  await run('UPDATE simulations SET turn_number = 4 WHERE id = ?;', [id]);
  const texts = await checkBudgetRequestCompliance(id, 4);
  assert.equal(texts.get(federation).length, 2);
  assert.deepEqual((await eventsOf(id, loyal)).map((row) => [row.kind, Number(row.relation_delta)]), [
    ['confederation_budget_request_accepted', 2], ['confederation_budget_request_fulfilled', 1]
  ]);
  assert.deepEqual((await eventsOf(id, lazy)).map((row) => [row.kind, Number(row.relation_delta)]), [
    ['confederation_budget_request_accepted', 2], ['confederation_budget_request_unfulfilled', -4]
  ]);
  assert.equal((await checkBudgetRequestCompliance(id, 5)).size, 0, 'provjera se radi jednom');

  // Novi zahtjevi: separatista se opet oglusuje (-5), lijena opet ne ulaze (-6 jer je drugi put zaredom).
  await sendManualBudgetRequestRecord(id, federation, { memberStateId: separatist, pots: ['infrastructure'] });
  await sendManualBudgetRequestRecord(id, federation, { memberStateId: lazy, pots: ['infrastructure', 'industry'] });
  assert.deepEqual((await eventsOf(id, separatist)).map((row) => Number(row.relation_delta)), [-3, -5]);
  await saveBudgetShares(lazy, { ...base, infrastructure: 13, military: 37 });
  await run('UPDATE simulations SET turn_number = 8 WHERE id = ?;', [id]);
  const second = await checkBudgetRequestCompliance(id, 8);
  assert.match(second.get(federation).join(' '), /2\. put zaredom/);
  assert.deepEqual((await eventsOf(id, lazy)).map((row) => Number(row.relation_delta)), [2, -4, 2, -6]);
  const after = await getConfederationBudgetRequestsRecord(id, federation);
  assert.equal(after.members.find((member) => member.stateId === lazy).missStreak, 2);
  assert.equal(after.members.find((member) => member.stateId === lazy).latest.compliance.result, 'unfulfilled');
  assert.deepEqual(await loadBudgetShares(lazy), { ...base, infrastructure: 13, military: 37 }, 'provjera ne mijenja budzet republike');
});

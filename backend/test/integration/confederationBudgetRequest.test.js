import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Issue #337/#351: budzetske preporuke KF republikama (REQ-SW-856, REQ-SW-857, REQ-SW-879, REQ-SW-880) na pravoj bazi.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-budget-request-')), 'br.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { saveMemberStance } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { sendConfederationBudgetRequests } = await import('../../src/services/confederation/confederationBudgetRequestService.js');
const { adjustConfederationBudgetInput } = await import('../../src/services/premier/confederationBudgetAdjust.js');
const { getMemberBudgetRecommendationRecord } = await import('../../src/services/confederation/budgetRequestRecordService.js');

await initializeDatabase();

const situation = () => ({ factors: { military: 1, education: 1, industry: 1, infrastructure: 1, foreign: 1 }, reasons: [] });

test('KF salje preporuke republikama koje zadrzavaju dio prihoda; bez odluke i bez posljedica na odnos (#351)', async () => {
  const { id, states } = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const byName = (name) => states.find((state) => state.name === name).id;
  const federation = byName('FNR Jugoslavija');
  const loyal = byName('NR Crna Gora');
  const separatist = byName('NR Slovenija');
  const player = byName('NR Hrvatska');
  await run('UPDATE simulation_confederation_members SET contribution_percent = 50 WHERE simulation_id = ? AND member_state_id IN (?, ?, ?);', [id, loyal, separatist, player]);
  await run('UPDATE simulation_states SET player_id = (SELECT id FROM simulation_players WHERE simulation_id = ? LIMIT 1) WHERE id = ?;', [id, player]);
  await run("UPDATE simulation_mandates SET enabled = 0 WHERE state_id = ? AND option_key = 'premier.budget';", [player]);
  await saveMemberStance(id, separatist, { powerBias: -40, independenceDesire: 90 });

  const funding = { contributionPercent: 60, delegated: 0.4 };
  const texts = await sendConfederationBudgetRequests({ simulationId: id, confederationId: federation, confederationName: 'FNRJ', turnNumber: 0, cycleTurns: 4, funding });
  const decisions = await all("SELECT state_id, status, payload_json FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = 'confederation_budget_request';", [id]);
  assert.equal(decisions.length, 3, 'preporuka samo republikama sa doprinosom 50%');
  assert.ok(decisions.every((row) => row.status === 'confirmed'), 'preporuka je odmah primljena, bez odluke na cekanju');
  const payload = JSON.parse(decisions[0].payload_json);
  assert.deepEqual(payload.kfCuts.cuts.map((cut) => cut.percent), [60, 60, 32]);
  assert.equal(Object.values(payload.recommendedShares).reduce((sum, value) => sum + value, 0), 100);
  assert.ok(texts.every((text) => /KF smanjuje svoja ulaganja/.test(text) && /samo preporuka/.test(text)));

  const events = await all("SELECT kind FROM simulation_relation_events WHERE simulation_id = ? AND kind LIKE 'confederation_budget_request%';", [id]);
  assert.equal(events.length, 0, 'nema posljedica na odnos');

  // AI premijer svake republike uvazava preporuku dok vazi (i separatisticka republika).
  const world = (stateId) => ({ simulationId: id, stateId });
  const context = { confederationMembers: new Map([[federation, [loyal, separatist, player]]]) };
  for (const stateId of [loyal, separatist]) {
    const adjusted = await adjustConfederationBudgetInput(world(stateId), { situation: situation() }, context, null);
    assert.equal(adjusted.situation.factors.infrastructure, 1.4);
  }

  // Republika vidi posljednju preporuku na svojoj Ekonomiji.
  const member = await getMemberBudgetRecommendationRecord(id, player);
  assert.equal(member.recommendation.active, true);
  assert.equal(member.recommendation.rows.length, 5);
  assert.equal(member.recommendation.kfCuts.cuts.length, 3);
  assert.equal((await getMemberBudgetRecommendationRecord(id, federation)).recommendation, null);

  // Isti potez: nema duple preporuke; sljedeci ciklus zamjenjuje raniju (njena provjera otpada).
  await sendConfederationBudgetRequests({ simulationId: id, confederationId: federation, confederationName: 'FNRJ', turnNumber: 0, cycleTurns: 4, funding });
  assert.equal(Number((await all("SELECT COUNT(*) AS total FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = 'confederation_budget_request';", [id]))[0].total), 3);
  await sendConfederationBudgetRequests({ simulationId: id, confederationId: federation, confederationName: 'FNRJ', turnNumber: 4, cycleTurns: 4, funding });
  const rows = await all("SELECT payload_json FROM simulation_pending_decisions WHERE simulation_id = ? AND state_id = ? AND kind = 'confederation_budget_request' ORDER BY id;", [id, player]);
  assert.equal(rows.length, 2);
  assert.equal(JSON.parse(rows[0].payload_json).compliance.result, 'void');
  const open = await all("SELECT COUNT(*) AS total FROM simulation_pending_decisions WHERE simulation_id = ? AND state_id = ? AND status = 'pending';", [id, player]);
  assert.equal(Number(open[0].total), 0, 'igrac nema sta da prihvati ili odbije');
});

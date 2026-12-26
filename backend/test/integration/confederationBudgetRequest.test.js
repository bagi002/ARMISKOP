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
const { applyPremierTurns } = await import('../../src/services/premier/premierTurnService.js');
const { checkBudgetRequestCompliance } = await import('../../src/services/confederation/budgetRequestComplianceService.js');
const { getConfederationBudgetRequestsRecord, getMemberBudgetRecommendationRecord } = await import('../../src/services/confederation/budgetRequestRecordService.js');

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

  // Svaka republika dobija preporuku, ali je prati koliko zeli: separatisticka je potpuno odbija (REQ-SW-1498).
  const world = (stateId) => ({ simulationId: id, stateId });
  const context = { confederationMembers: new Map([[federation, [loyal, separatist, player]]]) };
  await saveMemberStance(id, loyal, { powerBias: 40, independenceDesire: 5 });
  const inputOf = (stateId) => adjustConfederationBudgetInput(world(stateId), { situation: situation() }, context, null);
  const wills = [(await inputOf(loyal)).confederationRequest.will, (await inputOf(player)).confederationRequest.will, (await inputOf(separatist)).confederationRequest.will];
  assert.ok(wills[0] >= 80 && wills[1] > 0 && wills[1] < wills[0], `volja ${wills.join(', ')}`);
  assert.equal(wills[2], 0);
  assert.deepEqual((await inputOf(loyal)).situation, situation(), 'tezine vlade ostaju njene');

  // Republika vidi posljednju preporuku na svojoj Ekonomiji.
  const member = await getMemberBudgetRecommendationRecord(id, player);
  assert.equal(member.recommendation.active, true);
  assert.equal(member.recommendation.rows.length, 5);
  assert.equal(member.recommendation.kfCuts.cuts.length, 3);
  assert.equal((await getMemberBudgetRecommendationRecord(id, federation)).recommendation, null);

  // Isti potez: nema duple preporuke; nova prije roka ocjene zamjenjuje raniju (njena ocjena otpada).
  await sendConfederationBudgetRequests({ simulationId: id, confederationId: federation, confederationName: 'FNRJ', turnNumber: 0, cycleTurns: 4, funding });
  assert.equal(Number((await all("SELECT COUNT(*) AS total FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = 'confederation_budget_request';", [id]))[0].total), 3);
  await sendConfederationBudgetRequests({ simulationId: id, confederationId: federation, confederationName: 'FNRJ', turnNumber: 2, cycleTurns: 4, funding });
  const rows = await all("SELECT payload_json FROM simulation_pending_decisions WHERE simulation_id = ? AND state_id = ? AND kind = 'confederation_budget_request' ORDER BY id;", [id, player]);
  assert.equal(rows.length, 2);
  assert.equal(JSON.parse(rows[0].payload_json).compliance.result, 'void');
  const open = await all("SELECT COUNT(*) AS total FROM simulation_pending_decisions WHERE simulation_id = ? AND state_id = ? AND status = 'pending';", [id, player]);
  assert.equal(Number(open[0].total), 0, 'igrac nema sta da prihvati ili odbije');
});

test('vlada republike donosi budzet, pamti koliko prati preporuku, a KF dobija procenat (#1120)', async () => {
  const { id, states } = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const byName = (name) => states.find((state) => state.name === name).id;
  const federation = byName('FNR Jugoslavija');
  const [loyal, separatist] = [byName('NR Hrvatska'), byName('NR Slovenija')];
  await run('UPDATE simulation_confederation_members SET contribution_percent = 30 WHERE simulation_id = ? AND member_state_id IN (?, ?);', [id, loyal, separatist]);
  await saveMemberStance(id, loyal, { powerBias: 45, independenceDesire: 0 });
  await saveMemberStance(id, separatist, { powerBias: -45, independenceDesire: 95 });
  const send = (turnNumber) => sendConfederationBudgetRequests({
    simulationId: id, confederationId: federation, confederationName: 'FNRJ', turnNumber, cycleTurns: 4, funding: { contributionPercent: 40, delegated: 0.6 }
  });
  await send(0);
  await applyPremierTurns(id, 'before');
  const view = async (stateId) => (await getConfederationBudgetRequestsRecord(id, federation)).members.find((member) => member.stateId === stateId).latest;
  const [first, second] = [await view(loyal), await view(separatist)];
  assert.equal(first.uptake.will, 100);
  assert.ok(first.uptake.moved > 0, 'lojalna vlada pomjera raspodjelu');
  assert.match(second.uptake.text, /ne želi da se vodi preporukom KF/);
  assert.equal(second.uptake.moved, 0);
  assert.ok(first.fulfilment.percent > second.fulfilment.percent, `${first.fulfilment.percent}% prema ${second.fulfilment.percent}%`);
  assert.equal(first.fulfilment.final, false);

  // Nova preporuka u potezu ocjene ne brise ocjenu prethodne i ne trazi novo povecanje od republike koja je prati.
  await run('UPDATE simulations SET turn_number = 4 WHERE id = ?;', [id]);
  await send(4);
  assert.match((await checkBudgetRequestCompliance(id, 4)).get(federation).join(' '), /NR Hrvatska ispunjava \d+% budžetske preporuke KF/);
  const record = await getConfederationBudgetRequestsRecord(id, federation);
  const old = record.history.find((entry) => entry.memberId === loyal && entry.createdTurn === 0);
  assert.equal(old.fulfilment.final, true);
  assert.equal(old.fulfilment.percent, first.fulfilment.percent);
  const anchorOf = (entry) => entry.fulfilment.detail.match(/infrastruktura (\d+)% →/)[1];
  assert.equal(anchorOf(await view(loyal)), anchorOf(first), 'nova preporuka polazi od iste osnove, ne od vec povecanih procenata');
});

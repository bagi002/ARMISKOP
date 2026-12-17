import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Issue #337: budzetski zahtjevi KF republikama (REQ-SW-856..858) na pravoj bazi.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-budget-request-')), 'br.sqlite');

const { all, initializeDatabase, run } = await import('../src/config/database.js');
const { createSimulationFromTemplate } = await import('../src/services/maps/templateCreationService.js');
const { saveMemberStance } = await import('../src/repositories/confederation/confederationRulesRepository.js');
const { sendConfederationBudgetRequests } = await import('../src/services/confederation/confederationBudgetRequestService.js');
const { adjustConfederationBudgetInput } = await import('../src/services/premier/confederationBudgetAdjust.js');
const { answerPendingDecision } = await import('../src/services/government/pendingDecisionService.js');

await initializeDatabase();

const situation = () => ({ factors: { military: 1, education: 1, industry: 1, infrastructure: 1, foreign: 1 }, reasons: [] });

test('KF salje zahtjeve republikama koje zadrzavaju dio prihoda; AI odlucuje, igrac potvrdjuje', async () => {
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
  // Igrac sam vodi budzet (bez AI premijera za budzet), pa odgovara kroz odluke na cekanju.
  await run("UPDATE simulation_mandates SET enabled = 0 WHERE state_id = ? AND option_key = 'premier.budget';", [player]);
  await saveMemberStance(id, loyal, { powerBias: 30, independenceDesire: 5 });
  await saveMemberStance(id, separatist, { powerBias: -40, independenceDesire: 90 });

  const texts = await sendConfederationBudgetRequests({ simulationId: id, confederationId: federation, confederationName: 'FNRJ', turnNumber: 0, cycleTurns: 4 });
  const decisions = await all("SELECT state_id, status FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = 'confederation_budget_request';", [id]);
  const statusOf = (stateId) => decisions.find((row) => Number(row.state_id) === stateId)?.status;
  assert.equal(decisions.length, 3, 'zahtjev samo republikama sa doprinosom 50%');
  assert.equal(statusOf(loyal), 'confirmed');
  assert.equal(statusOf(separatist), 'rejected');
  assert.equal(statusOf(player), 'pending');
  assert.ok(texts.some((text) => text.includes('ceka odgovor')));

  const events = await all("SELECT kind, state_a_id FROM simulation_relation_events WHERE simulation_id = ? AND kind LIKE 'confederation_budget_request%';", [id]);
  assert.deepEqual(events.map((row) => [row.kind, Number(row.state_a_id)]).sort(), [
    ['confederation_budget_request_accepted', loyal], ['confederation_budget_request_ignored', separatist]
  ].sort());

  const world = (stateId) => ({ simulationId: id, stateId });
  const context = { confederationMembers: new Map([[federation, [loyal, separatist, player]]]) };
  const adjusted = await adjustConfederationBudgetInput(world(loyal), { situation: situation() }, context, null);
  assert.equal(adjusted.situation.factors.infrastructure, 1.4);
  const ignored = await adjustConfederationBudgetInput(world(separatist), { situation: situation() }, context, null);
  assert.equal(ignored.situation.factors.infrastructure, 1, 'odbijen zahtjev ne mijenja budzet republike');

  const pending = await all("SELECT id FROM simulation_pending_decisions WHERE simulation_id = ? AND state_id = ? AND kind = 'confederation_budget_request';", [id, player]);
  await answerPendingDecision(id, player, pending[0].id, 'confirm');
  const playerEvent = await all("SELECT kind FROM simulation_relation_events WHERE simulation_id = ? AND state_a_id = ? AND kind LIKE 'confederation_budget_request%';", [id, player]);
  assert.deepEqual(playerEvent.map((row) => row.kind), ['confederation_budget_request_accepted']);

  // Sljedeci ciklus: novi zahtjevi (AI odmah odgovara), stare posljedice se ne ponavljaju.
  await sendConfederationBudgetRequests({ simulationId: id, confederationId: federation, confederationName: 'FNRJ', turnNumber: 4, cycleTurns: 4 });
  const again = await all("SELECT COUNT(*) AS total FROM simulation_relation_events WHERE simulation_id = ? AND kind LIKE 'confederation_budget_request%';", [id]);
  assert.equal(Number(again[0].total), 5);
  const open = await all("SELECT COUNT(*) AS total FROM simulation_pending_decisions WHERE simulation_id = ? AND state_id = ? AND status = 'pending';", [id, player]);
  assert.equal(Number(open[0].total), 1, 'igrac dobija novi zahtjev za sljedeci ciklus');
});

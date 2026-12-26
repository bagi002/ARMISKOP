import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { describeDemandRule, normalizeDemandRule, resolveDemandByRule, selectDemandRule } from '../../../shared/confederation/demandRulePolicy.js';

// Trajna pravila za zahtjeve republika (REQ-SW-1444, Issue #899).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-pravila-')), 'pravila.sqlite');
const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyCabinetTurns } = await import('../../src/services/cabinet/cabinetTurnService.js');
const { applyDemandRules, getDemandRulesRecord, removeDemandRule, saveDemandRules, toggleDemandRule } = await import('../../src/services/confederation/demandRuleService.js');
const { listDemandRuleAnswers } = await import('../../src/repositories/confederation/demandRuleRepository.js');
const { getOpenPendingDecisionsForSimulation } = await import('../../src/services/government/pendingDecisionService.js');
const { captureTurnBaseline, completeTurnReports } = await import('../../src/services/turnReport/turnReportCapture.js');
const { getTurnReport } = await import('../../src/services/turnReport/turnReportService.js');
const { default: app } = await import('../../src/app.js');
await initializeDatabase();

const RULE = { thresholdPercent: 92, above: 'confirm', below: 'reject', asksWhenCold: false };

async function createGame() {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const id = Number(simulation.id);
  const stateId = Number(simulation.states.find((state) => state.name === 'FNR Jugoslavija').id);
  const playerId = Number(simulation.players[0].id);
  await run('UPDATE simulations SET current_year = 1962, current_month = 1 WHERE id = ?;', [id]);
  const pending = async () => (await getOpenPendingDecisionsForSimulation(id, { player: { id: playerId } })).pending
    .filter((entry) => entry.kind === 'confederation_rights_demand');
  return { id, stateId, playerId, pending };
}

// Isti zahtjev bez prava, da ishod zavisi samo od doprinosa.
async function askContribution(game, percent, { createdTurn = null } = {}) {
  await applyCabinetTurns(game.id, 'foreign');
  for (const decision of await game.pending()) {
    await run('UPDATE simulation_pending_decisions SET payload_json = ?, created_turn = COALESCE(?, created_turn) WHERE id = ?;',
      [JSON.stringify({ ...decision.payload, contributionPercent: percent, rules: null }), createdTurn, decision.id]);
  }
  return game.pending();
}

test('odluka pravila: granica, protivponuda, hladan odnos i zahtjev za pravima', () => {
  const rule = { ...RULE, asksWhenCold: true };
  const answer = (patch, demand) => resolveDemandByRule({ ...rule, ...patch }, { requestedPercent: 91, currentPercent: 94, relation: 5, ...demand });
  assert.equal(answer().answer, 'reject');
  assert.deepEqual(answer({}, { requestedPercent: 92 }), { answer: 'confirm', contributionPercent: 92 });
  assert.deepEqual(answer({ below: 'counter' }), { answer: 'counter', contributionPercent: 92 });
  assert.equal(answer({ below: 'counter', thresholdPercent: 95 }).answer, 'ask', 'ponuda ne smije podići doprinos');
  assert.equal(answer({}, { relation: -1 }).answer, 'ask');
  assert.equal(answer({ asksWhenCold: false }, { relation: -1 }).answer, 'reject');
  assert.equal(answer({}, { hasRights: true }).answer, 'ask');
  assert.equal(answer({}, { requestedPercent: null }).answer, 'ask');
  assert.equal(resolveDemandByRule(null, { requestedPercent: 91 }).answer, 'ask');
});

test('posebno pravilo ima prednost nad opštim, a ugašeno se ne računa', () => {
  const rules = [{ id: 1, memberId: null, isActive: true }, { id: 2, memberId: 7, isActive: true }, { id: 3, memberId: 8, isActive: false }];
  assert.deepEqual([7, 8, 9].map((id) => selectDemandRule(rules, id).id), [2, 1, 1]);
  assert.equal(selectDemandRule([], 7), null);
  assert.match(normalizeDemandRule({ ...RULE, thresholdPercent: 101 }).error, /od 0 do 100/);
  assert.match(normalizeDemandRule({ ...RULE, above: 'ask', below: 'ask' }).error, /bar na jedan/);
  assert.equal(normalizeDemandRule({ thresholdPercent: 90, above: 'confirm', below: 'ask' }).rule.asksWhenCold, true, 'zaštita je u početku uključena');
  assert.equal(describeDemandRule({ ...RULE, below: 'counter' }), 'Doprinos 92% ili više: prihvati; ispod 92%: ponudi 92%.');
});

test('novi igrač nema pravila, pa svi zahtjevi stižu njemu', async () => {
  const game = await createGame();
  const record = await getDemandRulesRecord(game.id, game.stateId);
  assert.deepEqual(record.rules, []);
  assert.ok(record.members.length >= 4);
  await applyCabinetTurns(game.id, 'foreign');
  assert.ok((await game.pending()).length >= 4);
});

test('pravilo odgovara istim putem kao igrač, a trag stoji u izvještaju poteza', async () => {
  const game = await createGame();
  const turnBefore = Number((await all('SELECT turn_number FROM simulations WHERE id = ?;', [game.id]))[0].turn_number);
  await captureTurnBaseline(game.id);
  await run('UPDATE simulations SET turn_number = turn_number + 1 WHERE id = ?;', [game.id]);
  const demands = await askContribution(game, 91);
  const special = Number(demands[0].payload.memberId);
  await run('UPDATE simulation_confederation_members SET contribution_percent = 94 WHERE member_state_id = ?;', [special]);
  await saveDemandRules(game.id, game.stateId, { ...RULE, memberIds: null });
  await saveDemandRules(game.id, game.stateId, { ...RULE, below: 'counter', memberIds: [special] });
  await applyDemandRules(game.id);
  assert.deepEqual(await game.pending(), []);

  const rows = await all("SELECT id, status, result_note FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = 'confederation_rights_demand';", [game.id]);
  assert.equal(rows.filter((row) => row.status === 'rejected').length, demands.length - 1);
  assert.ok(rows.every((row) => row.result_note.startsWith('Trajno pravilo.')));
  const events = await all("SELECT id FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'rights_demand_rejected';", [game.id]);
  assert.equal(events.length, demands.length - 1);
  const [{ percent }] = await all('SELECT contribution_percent AS percent FROM simulation_confederation_members WHERE member_state_id = ?;', [special]);
  assert.equal(percent, 92);

  await completeTurnReports(game.id);
  const [state] = (await getTurnReport(game.id, game.playerId)).states;
  assert.equal(state.ruleAnswers.length, demands.length);
  assert.deepEqual(state.ruleAnswers.filter(({ answer }) => answer === 'reject').map(({ relationDelta }) => relationDelta), Array(demands.length - 1).fill(-6));
  assert.deepEqual(state.ruleAnswers.filter(({ answer }) => answer === 'counter').map((row) => [row.contributionPercent, row.relationDelta]), [[92, 3]]);
  assert.deepEqual(await listDemandRuleAnswers(game.stateId, turnBefore), []);
});

test('ostavljen zahtjev, zahtjev za pravima i nezavisnost čekaju igrača', async () => {
  const game = await createGame();
  await saveDemandRules(game.id, game.stateId, { ...RULE, memberIds: null });
  const turn = Number((await all('SELECT turn_number FROM simulations WHERE id = ?;', [game.id]))[0].turn_number);
  await toggleDemandRule(game.id, game.stateId, (await getDemandRulesRecord(game.id, game.stateId)).rules[0].id, false);
  const demands = await askContribution(game, 91);
  assert.ok(demands.length, 'ugašeno pravilo ne odgovara');
  await toggleDemandRule(game.id, game.stateId, (await getDemandRulesRecord(game.id, game.stateId)).rules[0].id, true);
  const [older, withRights, independence, ownPlayer] = demands;
  await run('UPDATE simulation_pending_decisions SET created_turn = ? WHERE id = ?;', [turn - 1, older.id]);
  await run('UPDATE simulation_pending_decisions SET payload_json = ? WHERE id = ?;',
    [JSON.stringify({ ...withRights.payload, contributionPercent: 91, rules: { unAllowed: true } }), withRights.id]);
  await run("UPDATE simulation_pending_decisions SET kind = 'independence_response' WHERE id = ?;", [independence.id]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [game.playerId, ownPlayer.payload.memberId]);
  await applyDemandRules(game.id);
  const open = (await all("SELECT id FROM simulation_pending_decisions WHERE simulation_id = ? AND status = 'pending' AND kind IN ('confederation_rights_demand', 'independence_response') ORDER BY id;", [game.id])).map(({ id }) => Number(id));
  assert.deepEqual(open, [older.id, withRights.id, independence.id, ownPlayer.id].sort((left, right) => left - right));
});

test('novo pravilo zamjenjuje staro istog opsega, gasi se i briše, a tuđi igrač nema pristup', async (t) => {
  const game = await createGame();
  const { members } = await getDemandRulesRecord(game.id, game.stateId);
  await saveDemandRules(game.id, game.stateId, { ...RULE, memberIds: [members[0].id, members[1].id] });
  const saved = await saveDemandRules(game.id, game.stateId, { ...RULE, thresholdPercent: 80, memberIds: [members[0].id] });
  assert.deepEqual(saved.rules.map((rule) => [rule.memberId, rule.thresholdPercent, rule.isActive]), [[members[0].id, 80, true], [members[1].id, 92, true]]);
  assert.equal((await toggleDemandRule(game.id, game.stateId, saved.rules[0].id, false)).rules[0].isActive, false);
  assert.equal((await removeDemandRule(game.id, game.stateId, saved.rules[0].id)).rules.length, 1);
  await assert.rejects(removeDemandRule(game.id, game.stateId, saved.rules[0].id), /nije pronađeno/);
  await assert.rejects(saveDemandRules(game.id, game.stateId, { ...RULE, memberIds: [] }), /bar jednu/);
  await assert.rejects(saveDemandRules(game.id, game.stateId, { ...RULE, memberIds: [game.stateId] }), /nije republika/);
  await run('DELETE FROM simulation_confederation_members WHERE member_state_id = ?;', [members[1].id]);
  assert.equal((await getDemandRulesRecord(game.id, game.stateId)).rules.length, 0, 'republika van konfederacije nema pravilo');

  const { lastID: stranger } = await run("INSERT INTO simulation_players (simulation_id, name, color, seat_order) VALUES (?, 'Boris', '#446688', 5);", [game.id]);
  await run("UPDATE simulations SET mode = 'multiplayer' WHERE id = ?;", [game.id]);
  const server = app.listen(0);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}/api/simulations/${game.id}/states/${game.stateId}/government/demand-rules`;
  const send = (playerId, options) => fetch(base, { headers: { 'Content-Type': 'application/json', 'X-Player-Id': String(playerId) }, ...options });
  const body = JSON.stringify({ ...RULE, memberIds: null });
  assert.deepEqual([(await send(stranger)).status, (await send(stranger, { method: 'POST', body })).status], [403, 403]);
  const own = await send(game.playerId, { method: 'POST', body });
  assert.equal(own.status, 200);
  assert.equal((await own.json()).data.rules.length, 1);
});

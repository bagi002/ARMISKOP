import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { countJointDecisions, groupJointDecisions } from '../../../shared/government/jointDecisions.js';
import { countWaitingTasks, mergeSameTasks } from '../../../shared/turnTasks/turnTaskPolicy.js';

// REQ-SW-1410 (Issue #887): zahtjevi republika iz istog poteza su jedna depeša i jedno slanje, a svaka odluka ostaje zasebna.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-joint-')), 'joint.sqlite');
const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyCabinetTurns } = await import('../../src/services/cabinet/cabinetTurnService.js');
const { getOpenPendingDecisionsForSimulation } = await import('../../src/services/government/pendingDecisionService.js');
const { answerRightsDemands, getRightsDemandsRecord } = await import('../../src/services/confederation/rightsDemandGroupService.js');
const { findMemberRules } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { getCommandSummary } = await import('../../src/services/multiplayer/commandSummaryService.js');
const { default: app } = await import('../../src/app.js');
await initializeDatabase();

const isDemand = (entry) => entry.kind === 'confederation_rights_demand';

async function createDemands() {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const id = Number(simulation.id);
  const stateId = Number(simulation.states.find((state) => state.name === 'FNR Jugoslavija').id);
  const playerId = Number(simulation.players[0].id);
  await run('UPDATE simulations SET current_year = 1962, current_month = 1 WHERE id = ?;', [id]);
  await applyCabinetTurns(id, 'foreign');
  const pending = async () => (await getOpenPendingDecisionsForSimulation(id, { player: { id: playerId } })).pending.filter(isDemand);
  return { id, stateId, playerId, demands: await pending(), pending };
}

const memberOf = async (game, decision) => (await all(
  'SELECT contribution_percent AS percent FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;',
  [game.id, decision.payload.memberId]))[0].percent;
const relationTo = async (game, decision) => (await getRelation(game.id, game.stateId, Number(decision.payload.memberId))) ?? 0;
async function getRelation(id, left, right) {
  const [row] = await all('SELECT value FROM simulation_relations WHERE simulation_id = ? AND state_a_id = ? AND state_b_id = ?;',
    [id, Math.min(left, right), Math.max(left, right)]);
  return row?.value;
}

test('grupa je ista vrsta, isti primalac i isti potez; ostale odluke ostaju zasebne', () => {
  const demand = (id, stateId, createdTurn) => ({ id, kind: 'confederation_rights_demand', stateId, createdTurn });
  const groups = groupJointDecisions([demand(1, 5, 3), { id: 2, kind: 'credit_offer', stateId: 5, createdTurn: 3 }, demand(3, 5, 3), demand(4, 6, 3), demand(5, 5, 4)]);
  assert.deepEqual(groups.map((group) => group.map(({ id }) => id)), [[1, 3], [2], [4], [5]]);
  assert.equal(countJointDecisions(undefined), 0);
});

test('zajednička odluka je jedan red i broji se jednom, i kad je dio odložen', () => {
  const item = (key, urgency, deadlineTurn, memberName) => ({
    key, source: 'decision', urgency, deadlineTurn, title: key, memberName, isJoint: true, groupKey: 'g', groupTitle: 'Zahtjevi republika', target: { id: key }
  });
  const [merged, ...rest] = mergeSameTasks([item('a', 'waiting', 9, 'Srbija'), item('b', 'now', 8, 'Hrvatska')]);
  assert.equal(rest.length, 0);
  assert.deepEqual([merged.title, merged.detail, merged.urgency, merged.deadlineTurn, merged.count], ['Zahtjevi republika: 2', 'Srbija, Hrvatska', 'now', 8, 1]);
  assert.equal(countWaitingTasks([merged]), 1);
});

test('jedno slanje: prihvat, kontraponuda i odbijanje, a greška jedne republike ne zaustavlja ostale', async () => {
  const game = await createDemands();
  assert.ok(game.demands.length >= 4, `zahtjeva: ${game.demands.length}`);
  const summary = await getCommandSummary(game.id, game.playerId);
  const rows = summary.tasks.items.filter((item) => item.title.startsWith('Zahtjevi republika'));
  assert.deepEqual(rows.map((row) => [row.title, row.count]), [[`Zahtjevi republika: ${game.demands.length}`, 1]]);

  const { demands: details } = await getRightsDemandsRecord(game.id, game.stateId);
  assert.equal(details.length, game.demands.length);
  assert.ok(details.every((entry) => entry.grossIncome > 0 && entry.rights && Number.isFinite(entry.relation)));

  const [accepted, countered, rejected, broken] = game.demands;
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;', [game.id, broken.payload.memberId]);
  const before = { rejected: await memberOf(game, rejected), relation: await relationTo(game, rejected) };
  const { results } = await answerRightsDemands(game.id, game.stateId, {
    answers: [
      { decisionId: broken.id, answer: 'confirm' }, { decisionId: accepted.id, answer: 'confirm' },
      { decisionId: countered.id, answer: 'confirm', contributionPercent: 77 }, { decisionId: rejected.id, answer: 'reject' }
    ]
  });
  assert.deepEqual(results.map(({ decisionId, status }) => [decisionId, status]),
    [[broken.id, 'failed'], [accepted.id, 'answered'], [countered.id, 'answered'], [rejected.id, 'answered']]);
  assert.ok(results[0].message);
  assert.equal(await memberOf(game, accepted), Number(accepted.payload.contributionPercent));
  assert.equal(await memberOf(game, countered), 77);
  assert.equal(await memberOf(game, rejected), before.rejected);
  assert.equal(await relationTo(game, rejected), before.relation - 6);
});

test('kontraponuda mijenja tražena prava, a ne dira stav ni netražena prava (REQ-SW-1501, #1125)', async () => {
  const game = await createDemands();
  const [first] = game.demands;
  const memberId = Number(first.payload.memberId);
  const rules = { unAllowed: false, armyAllowed: true, armyLimit: null, universityControl: 'autonomous' };
  await run('UPDATE simulation_confederation_members SET un_allowed = 0, army_allowed = 0, army_limit = NULL, weapon_limits = NULL, university_control = ? WHERE simulation_id = ? AND member_state_id = ?;', ['federal', game.id, memberId]);
  await run('UPDATE simulation_pending_decisions SET payload_json = ? WHERE id = ?;', [JSON.stringify({ ...first.payload, rules }), first.id]);
  const before = await findMemberRules(game.id, memberId);
  await assert.rejects(answerRightsDemands(game.id, game.stateId, { answers: [{ decisionId: first.id, answer: 'confirm', rules: { armyLimit: -5 } }] }));
  const { results } = await answerRightsDemands(game.id, game.stateId, { answers: [
    { decisionId: first.id, answer: 'confirm', contributionPercent: before.contributionPercent, rules: { armyAllowed: true, armyLimit: 2500, universityControl: 'guided', powerBias: 99 } }
  ] });
  assert.equal(results[0].status, 'answered', results[0].message);
  const after = await findMemberRules(game.id, memberId);
  assert.deepEqual([after.armyAllowed, after.armyLimit, after.universityControl, after.unAllowed, after.contributionPercent], [true, 2500, 'guided', false, before.contributionPercent]);
  assert.notEqual(after.powerBias, 99);
});

test('ponovljeno slanje ne mijenja ništa, a odlaganje ostavlja zahtjev otvorenim', async () => {
  const game = await createDemands();
  const [first, second] = game.demands;
  const body = { answers: [{ decisionId: first.id, answer: 'reject' }, { decisionId: first.id, answer: 'confirm' }] };
  const [one, two] = await Promise.all([answerRightsDemands(game.id, game.stateId, body), answerRightsDemands(game.id, game.stateId, body)]);
  assert.deepEqual([one, two].map(({ results }) => results.map(({ status }) => status)), [['answered'], ['already_answered']]);
  const events = await all("SELECT id FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'rights_demand_rejected';", [game.id]);
  assert.equal(events.length, 1);
  await answerRightsDemands(game.id, game.stateId, { answers: [{ decisionId: second.id, answer: 'defer' }] });
  assert.ok((await game.pending()).some(({ id, expiresTurn }) => id === second.id && expiresTurn >= second.expiresTurn));
});

test('neispravan odgovor se odbija prije izmjena, a tuđa odluka nije dostupna', async (t) => {
  const game = await createDemands();
  const [first] = game.demands;
  for (const answers of [[], [{ decisionId: first.id, answer: 'war' }], [{ decisionId: first.id, answer: 'confirm', contributionPercent: 101 }]]) {
    await assert.rejects(answerRightsDemands(game.id, game.stateId, { answers }));
  }
  const other = await answerRightsDemands(game.id, Number(first.payload.memberId), { answers: [{ decisionId: first.id, answer: 'confirm' }] });
  assert.equal(other.results[0].status, 'failed');
  assert.equal((await game.pending()).length, game.demands.length);

  const { lastID: stranger } = await run("INSERT INTO simulation_players (simulation_id, name, color, seat_order) VALUES (?, 'Boris', '#446688', 5);", [game.id]);
  await run("UPDATE simulations SET mode = 'multiplayer' WHERE id = ?;", [game.id]);
  const server = app.listen(0);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}/api/simulations/${game.id}/states/${game.stateId}/government/rights-demands`;
  const headers = { 'Content-Type': 'application/json', 'X-Player-Id': String(stranger) };
  assert.equal((await fetch(base, { headers })).status, 403);
  assert.equal((await fetch(`${base}/answers`, { method: 'POST', headers, body: JSON.stringify({ answers: [{ decisionId: first.id, answer: 'reject' }] }) })).status, 403);
});

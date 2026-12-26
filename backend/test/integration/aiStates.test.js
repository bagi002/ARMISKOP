import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { decideAiPeace, listPeaceBurdens } from '../../../shared/game/aiStateConsent.js';

// AI drzave u partijama sa igracima (REQ-SW-574): pristanak, rat bez potvrde i odluke koje ne idu ljudima.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-ai-test-')), 'ai.sqlite');

const { all } = await import('../../src/config/database.js');
const { initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { createPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');
const { executePremierWar } = await import('../../src/services/premier/premierWarService.js');
const { applyAiStateTurn } = await import('../../src/services/multiplayer/aiStateTurnService.js');
const { applyPeaceNegotiationTurn } = await import('../../src/services/peace/peaceNegotiationAi.js');
const { isAiControlledState, listAiControlledStateIds } = await import('../../src/services/multiplayer/aiStateControl.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();

const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}/api/simulations`;
test.after(() => server.close());

async function call(method, url, { playerId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (playerId) headers['X-Player-Id'] = String(playerId);
  const response = await fetch(`${baseUrl}${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, json: await response.json() };
}

const STATES = [
  { name: 'Alfa', type: 'standard', startingBudgetEur: 500000, territoryKm2: 40000, playerIndex: 0 },
  { name: 'Beta', type: 'standard', startingBudgetEur: 500000, territoryKm2: 30000 },
  { name: 'Gama', type: 'standard', startingBudgetEur: 500000, territoryKm2: 20000 }
];

async function createGame(mode = 'single_player') {
  const players = mode === 'gm' ? [] : [{ name: 'Ana' }];
  const states = mode === 'gm' ? STATES.map(({ playerIndex, ...rest }) => rest) : STATES;
  const simulation = await createSimulationRecord({ name: `AI ${mode}`, startYear: 2030, mode, players, states });
  const ids = Object.fromEntries(simulation.states.map((state) => [state.name, Number(state.id)]));
  return { id: Number(simulation.id), ids, ana: simulation.players[0] };
}

async function startWar(game) {
  const war = await call('POST', `/${game.id}/wars`, {
    playerId: game.ana.id, body: { name: 'Rat', sideAParticipantIds: [game.ids.Alfa], sideBParticipantIds: [game.ids.Beta] }
  });
  assert.equal(war.status, 201, JSON.stringify(war.json));
  const [row] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [game.id]);
  const participants = await all('SELECT id, state_id FROM simulation_war_participants WHERE war_id = ?;', [row.id]);
  const participant = Object.fromEntries(participants.map((entry) => [Number(entry.state_id), Number(entry.id)]));
  return { warId: Number(row.id), participant };
}

async function openDecisionsOf(simulationId, stateIds) {
  const rows = await all("SELECT state_id FROM simulation_pending_decisions WHERE simulation_id = ? AND status = 'pending';", [simulationId]);
  return rows.filter((row) => stateIds.has(Number(row.state_id)));
}

test('ciste funkcije: ustupci AI drzave i odluka o miru', () => {
  const peace = {
    clauses: [{ type: 'reparation', debtorParticipantId: 7, creditorParticipantId: 3 }, { type: 'territory_transfer', fromParticipantId: 3, toParticipantId: 7 }],
    occupationDecisions: [{ holderStateId: 1, officialStateId: 2, decision: 'annex' }]
  };
  assert.deepEqual(listPeaceBurdens(peace, { aiStateId: 2, participantIds: [7] }), ['plaćanje reparacija', 'pripajanje okupirane teritorije']);
  assert.deepEqual(listPeaceBurdens(peace, { aiStateId: 9, participantIds: [3] }), ['predaja teritorije']);
  const base = { accept: true, reason: 'ne dobijamo teritoriju' };
  assert.equal(decideAiPeace({ base, lost: false, burdens: ['predaja teritorije'] }).accept, false);
  assert.equal(decideAiPeace({ base, lost: true, burdens: ['predaja teritorije'] }).accept, true);
  assert.equal(decideAiPeace({ base, lost: false, burdens: [] }).accept, true);
  assert.equal(decideAiPeace({ base: { accept: false, reason: 'x' }, lost: true, burdens: [] }).accept, false);
});

test('AI drzave postoje samo u modovima sa aiStatesWithoutPlayer', async () => {
  const sp = await createGame('single_player');
  assert.deepEqual([...(await listAiControlledStateIds(sp.id))].sort(), [sp.ids.Beta, sp.ids.Gama].sort());
  assert.equal(await isAiControlledState(sp.id, sp.ids.Alfa), false);
  const gm = await createGame('gm');
  assert.equal((await listAiControlledStateIds(gm.id)).size, 0);
  assert.deepEqual(await applyAiStateTurn(gm.id), { proposals: [], decisions: [] });
});

test('kredit AI drzavi ne prolazi bez AI odluke', async () => {
  const sp = await createGame();
  const credit = await call('POST', `/${sp.id}/state-budget-transfers`, {
    playerId: sp.ana.id,
    body: { mode: 'credit', amount: 1000, fromStateId: sp.ids.Alfa, toStateId: sp.ids.Beta, interestPercent: 50, installmentCount: 4 }
  });
  assert.equal(credit.status, 202, JSON.stringify(credit.json));
  assert.deepEqual(credit.json.data.proposal.requiredAiStateIds, [sp.ids.Beta]);
  const before = await all('SELECT id FROM simulation_state_budget_transfers WHERE simulation_id = ?;', [sp.id]);
  assert.equal(before.length, 0);
  const { proposals } = await applyAiStateTurn(sp.id);
  assert.equal(proposals[0].status, 'rejected');
  assert.match(proposals[0].resultMessage, /AI država Beta odbija/);
});

test('mir nepovoljan po AI drzavu koja ne gubi rat se ne potpisuje (odbijanje ili kontra)', async () => {
  const sp = await createGame();
  const { warId, participant } = await startWar(sp);
  const peace = await call('POST', `/${sp.id}/wars/${warId}/peace-agreements`, {
    playerId: sp.ana.id,
    body: {
      name: 'Diktirani mir', type: 'comprehensive',
      signatoryParticipantIds: [participant[sp.ids.Alfa], participant[sp.ids.Beta]],
      clauses: [{ type: 'reparation', debtorParticipantId: participant[sp.ids.Beta], creditorParticipantId: participant[sp.ids.Alfa], totalAmount: 100000, installmentCount: 4 }]
    }
  });
  assert.equal(peace.status, 202, JSON.stringify(peace.json));
  // Mir je pregovor (REQ-SW-609): AI odbija reparacije ili salje kontra-ponudu bez njih; mir se ne potpisuje.
  assert.deepEqual(peace.json.data.negotiation.rounds[0].requiredAiStateIds, [sp.ids.Beta]);
  const { answered } = await applyPeaceNegotiationTurn(sp.id);
  assert.ok(['reject', 'counter'].includes(answered[0].action));
  const [war] = await all('SELECT status FROM simulation_wars WHERE id = ?;', [warId]);
  assert.equal(war.status, 'active');
});

test('AI drzava kao saveznik ulazi u rat tek uz AI odluku', async () => {
  const sp = await createGame();
  const { warId } = await startWar(sp);
  const ally = await call('POST', `/${sp.id}/wars/${warId}/participants`, { playerId: sp.ana.id, body: { side: 'A', participantIds: [sp.ids.Gama] } });
  assert.equal(ally.status, 202, JSON.stringify(ally.json));
  const before = await all('SELECT id FROM simulation_war_participants WHERE war_id = ? AND state_id = ?;', [warId, sp.ids.Gama]);
  assert.equal(before.length, 0);
  const { proposals } = await applyAiStateTurn(sp.id);
  assert.ok(['accepted', 'rejected'].includes(proposals[0].status));
});

test('odluke AI drzava se zatvaraju u istom potezu i ne cekaju igraca', async () => {
  const sp = await createGame();
  await createPendingDecision({
    simulationId: sp.id, stateId: sp.ids.Beta, post: 'foreign', optionKey: 'foreign.consent', kind: 'credit_request',
    payload: { borrowerId: sp.ids.Alfa, borrowerName: 'Alfa', lenderId: sp.ids.Beta, lenderName: 'Beta', amount: 10000000, interestPercent: 5, installmentCount: 4 },
    summary: 'Alfa trazi kredit', visibleTurn: 0
  });
  await createPendingDecision({
    simulationId: sp.id, stateId: sp.ids.Gama, post: 'premier', optionKey: 'premier.war', kind: 'declare_war',
    payload: { targetId: sp.ids.Beta, targetName: 'Beta', stateName: 'Gama' }, summary: 'Gama - Beta', visibleTurn: 0
  });
  const ai = await listAiControlledStateIds(sp.id);
  assert.equal((await openDecisionsOf(sp.id, ai)).length, 2);
  const { decisions } = await applyAiStateTurn(sp.id);
  assert.equal((await openDecisionsOf(sp.id, ai)).length, 0);
  assert.equal(decisions.find((entry) => entry.kind === 'declare_war')?.answer, 'confirm');
});

test('AI drzava objavljuje rat bez ljudske potvrde, GM i dalje potvrdjuje', async () => {
  for (const mode of ['single_player', 'gm']) {
    const game = await createGame(mode);
    const report = { actions: [], skipped: [] };
    await executePremierWar({
      simulationId: game.id, params: { autoDeclare: false }, report, turnNumber: 0,
      world: { stateId: game.ids.Gama, stateName: 'Gama' },
      plan: { actions: [{ type: 'declare', targetId: game.ids.Beta, targetName: 'Beta', reason: 'Objava rata drzavi Beta' }] }
    });
    const open = await openDecisionsOf(game.id, new Set([game.ids.Gama]));
    assert.equal(open.length, mode === 'gm' ? 1 : 0, mode);
  }
});

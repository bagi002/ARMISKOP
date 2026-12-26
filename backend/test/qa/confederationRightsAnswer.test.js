import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// Tok i odgovor na predlog uslova konfederaciji (REQ-SW-664).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-rights-answer-')), 'ra.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { createPlayerRightsProposals } = await import('../../src/services/confederation/rightsProposePulse.js');
const decisions = await import('../../src/services/government/pendingDecisionService.js');
const { getStateRelationsRecord } = await import('../../src/services/diplomacy/diplomacyReadService.js');
const { executeSimulationNextTurnRecord } = await import('../../src/services/simulationNextTurnService.js');
const { insertRightsAnswers } = await import('../../src/repositories/confederation/rightsAnswerRepository.js');
const { expirePendingDecisions } = await import('../../src/repositories/government/pendingDecisionRepository.js');

await initializeDatabase();
const load = (relative) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${relative}`, import.meta.url)));

async function sendProposal() {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const id = Number(simulation.id);
  const stateId = (name) => Number(simulation.states.find((state) => state.name === name).id);
  const memberId = stateId('NR Srbija');
  const confederationId = stateId('FNR Jugoslavija');
  const player = { id: simulation.players[0].id };
  await run('UPDATE simulation_states SET player_id = NULL WHERE simulation_id = ?;', [id]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [player.id, memberId]);
  await run('UPDATE simulations SET current_year = start_year + 2, current_month = 1 WHERE id = ?;', [id]);
  await createPlayerRightsProposals(id);
  const { pending } = await decisions.getPendingDecisionsRecord(id, memberId);
  const proposal = pending.find((entry) => entry.kind === 'confederation_rights_propose');
  await decisions.answerPendingDecision(id, memberId, proposal.id, 'confirm', null, { contributionPercent: 15 });
  const demand = (await decisions.getPendingDecisionsRecord(id, confederationId)).pending
    .find((entry) => entry.kind === 'confederation_rights_demand' && Number(entry.payload.memberId) === memberId);
  const negotiation = async (viewer = player) => (
    await getStateRelationsRecord(id, memberId, { player: viewer })
  ).confederationMembership.negotiation;
  const answers = async () => (await decisions.getPendingDecisionsRecord(id, memberId)).pending
    .filter((entry) => entry.kind === 'confederation_rights_answer');
  return { id, memberId, confederationId, player, demand, negotiation, answers };
}

test('AI KF odgovara u sljedecem potezu: status, jedna depesa, Pročitano', async () => {
  const game = await sendProposal();
  const waiting = await game.negotiation();
  const [{ turn_number: turn }] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [game.id]);
  assert.equal(waiting.status, 'pending');
  assert.match(waiting.detail, new RegExp(`potez ${turn + 1}\\.`));

  await executeSimulationNextTurnRecord(game.id, { battleRounds: [] });

  const answered = await game.negotiation();
  assert.ok(['confirmed', 'rejected'].includes(answered.status), answered.status);
  assert.equal(answered.resolvedTurn, turn + 1);
  const [answer, ...rest] = await game.answers();
  assert.equal(rest.length, 0);
  assert.equal(answer.payload.outcome, answered.status);
  assert.equal(answer.payload.note, answered.detail);

  const card = load('utils/governmentCabinetUi.js').describePendingDecision(answer, { turnNumber: turn + 1 });
  assert.match(card.consequence, /Tražio si: doprinos 15%/);
  const actions = renderInRouter(React.createElement(load('components/government/PendingDecisionActions.jsx').default, {
    decision: answer, canEdit: true, onAnswer() {}
  }));
  assert.match(actions, /Pročitano/);
  assert.doesNotMatch(actions, /Odbij/);
  const status = renderInRouter(React.createElement(load('components/diplomacy/RightsNegotiationStatus.jsx').default, {
    negotiation: answered
  }));
  assert.match(status, /odgovor u potezu/);

  await decisions.answerPendingDecision(game.id, game.memberId, answer.id, 'confirm');
  await insertRightsAnswers(game.id, turn + 1);
  assert.equal((await game.answers()).length, 0);
});

for (const [answerKind, outcome] of [['confirm', 'confirmed'], ['reject', 'rejected']]) {
  test(`odgovor premijera "${answerKind}" odmah stize clanici`, async () => {
    const game = await sendProposal();
    await decisions.answerPendingDecision(game.id, game.confederationId, game.demand.id, answerKind);
    const [answer] = await game.answers();
    assert.equal(answer.payload.outcome, outcome);
    assert.equal((await game.negotiation()).status, outcome);
  });
}

test('neizvrsen zahtjev takodje stize clanici', async () => {
  const game = await sendProposal();
  await run('UPDATE simulation_pending_decisions SET payload_json = ? WHERE id = ?;',
    [JSON.stringify({ memberId: game.memberId, contributionPercent: null, rules: null }), game.demand.id]);
  await decisions.answerPendingDecision(game.id, game.confederationId, game.demand.id, 'confirm');
  assert.equal((await game.answers())[0].payload.outcome, 'failed');
});

test('istek roka pravi tacno jednu depesu', async () => {
  const game = await sendProposal();
  const turn = game.demand.expiresTurn + 1;
  await expirePendingDecisions(game.id, turn);
  await insertRightsAnswers(game.id, turn);
  await insertRightsAnswers(game.id, turn);
  const answers = await game.answers();
  assert.equal(answers.length, 1);
  assert.equal(answers[0].payload.outcome, 'expired');
});

test('pregovor vide vlasnik i GM, ne drugi igrac ni posmatrac', async () => {
  const game = await sendProposal();
  assert.equal(await game.negotiation({ id: game.player.id + 1000 }), null);
  assert.equal(await game.negotiation(null), null);
  assert.ok(await game.negotiation({ id: 0, isGm: true }));
});

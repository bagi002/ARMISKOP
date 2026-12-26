import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// Odgovor na ponudu drzave igraca stize kao depesa (REQ-SW-681).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-offer-answer-')), 'oa.sqlite');

const { initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const decisions = await import('../../src/services/government/pendingDecisionService.js');
const { createDiplomacyOffer } = await import('../../src/services/diplomacy/diplomacyOfferService.js');
const { findOffer } = await import('../../src/repositories/diplomacy/treatyOfferRepository.js');
const { executeSimulationNextTurnRecord } = await import('../../src/services/simulationNextTurnService.js');
const { insertCurrentOfferAnswers } = await import('../../src/repositories/diplomacy/offerAnswerRepository.js');

await initializeDatabase();
const load = (relative) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${relative}`, import.meta.url)));

async function createGame() {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const id = Number(simulation.id);
  const stateId = (name) => Number(simulation.states.find((state) => state.name === name).id);
  const playerStateId = stateId('NR Srbija');
  const aiStateId = stateId('NR Hrvatska');
  await run('UPDATE simulation_states SET player_id = NULL WHERE simulation_id = ?;', [id]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [simulation.players[0].id, playerStateId]);
  const answers = async () => (await decisions.getPendingDecisionsRecord(id, playerStateId)).pending
    .filter((entry) => entry.kind === 'treaty_offer_answer');
  return { id, playerStateId, aiStateId, answers };
}

test('AI drzava odgovara u sljedecem potezu i igrac dobija tacno jednu depesu', async () => {
  const game = await createGame();
  const offerId = await createDiplomacyOffer(game.id, {
    fromStateId: game.playerStateId, toStateId: game.aiStateId, kind: 'non_aggression', terms: { durationTurns: 8 }
  });
  await executeSimulationNextTurnRecord(game.id, { battleRounds: [] });

  const offer = await findOffer(game.id, offerId);
  assert.ok(['accepted', 'rejected'].includes(offer.status), offer.status);
  const [answer, ...rest] = await game.answers();
  assert.equal(rest.length, 0);
  assert.equal(answer.payload.offerId, offerId);
  assert.equal(answer.payload.outcome, offer.status);

  const card = load('utils/governmentCabinetUi.js').describePendingDecision(answer, { turnNumber: offer.resolvedTurn });
  assert.match(card.consequence, /Pakt o nenapadanju državi NR Hrvatska/);
  const actions = renderInRouter(React.createElement(load('components/government/PendingDecisionActions.jsx').default, {
    decision: answer, canEdit: true, onAnswer() {}
  }));
  assert.match(actions, /Pročitano/);
  assert.doesNotMatch(actions, /Odbij/);

  await insertCurrentOfferAnswers(game.id);
  assert.equal((await game.answers()).length, 1);
  await decisions.answerPendingDecision(game.id, game.playerStateId, answer.id, 'confirm');
  await insertCurrentOfferAnswers(game.id);
  assert.equal((await game.answers()).length, 0);
});

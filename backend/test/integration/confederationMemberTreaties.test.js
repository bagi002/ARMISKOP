import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TREATY_KINDS, resolveOfferDenial } from '../../../shared/diplomacy/index.js';
import { normalizeMandateParams } from '../../../shared/government/index.js';

// Issue #1169: clanica i njena konfederacija ne salju jedna drugoj medjudrzavne sporazume (REQ-SW-1540, REQ-SW-1541).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-kf-treaties-')), 'kt.sqlite');

const { initializeDatabase, all, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { answerDiplomacyOffer, createDiplomacyOffer } = await import('../../src/services/diplomacy/diplomacyOfferService.js');
const { loadStateDiplomacyLimits } = await import('../../src/services/diplomacy/diplomacyRestrictionService.js');
const { findOffer, insertOffer, listPendingOffers } = await import('../../src/repositories/diplomacy/treatyOfferRepository.js');
const { applyDiplomacyTurn } = await import('../../src/repositories/diplomacy/diplomacyTurnRepository.js');
const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { deleteConfederationMember, insertConfederationMember } = await import('../../src/repositories/cabinet/cabinetLookupRepository.js');
const { loadPremierWorld } = await import('../../src/services/premier/premierWorldService.js');
const { TREATY_HANDLER } = await import('../../src/services/foreign/foreignTreatyHandler.js');

await initializeDatabase();

const KINDS = Object.keys(TREATY_KINDS);
const termsOf = (kind) => ({ durationTurns: TREATY_KINDS[kind].minTurns, ...(kind === 'passage' ? { direction: 'mutual' } : {}) });

async function createGame() {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const id = Number(simulation.id);
  const stateId = (name) => Number(simulation.states.find((state) => state.name === name).id);
  const serbia = stateId('NR Srbija');
  const [member] = await all('SELECT confederation_state_id AS id FROM simulation_confederation_members WHERE member_state_id = ?;', [serbia]);
  return { id, serbia, croatia: stateId('NR Hrvatska'), bulgaria: stateId('NR Bugarska'), federation: Number(member.id) };
}

const pendingOffer = (game, fromStateId, toStateId, kind = 'non_aggression') => insertOffer(game.id, {
  kind, fromStateId, toStateId, terms: termsOf(kind), createdTurn: 0, deadlineTurn: 20
});
const statusOf = async (game, offerId) => (await findOffer(game.id, offerId)).status;

test('pravilo: nijedan sporazum izmedju clanice i njene konfederacije, ostali odnosi kao ranije', () => {
  const federation = { stateId: 1, name: 'KF', patronIds: [] };
  const member = { stateId: 2, name: 'Republika', confederationId: 1, confederationName: 'KF', foreignAutonomy: 'full', patronIds: [] };
  const foreign = { stateId: 9, name: 'Strana', patronIds: [] };
  for (const kind of KINDS) {
    assert.match(resolveOfferDenial(kind, member, federation), /Republika je članica konfederacije KF/, kind);
    assert.equal(resolveOfferDenial(kind, federation, member), resolveOfferDenial(kind, member, federation), kind);
    assert.equal(resolveOfferDenial(kind, member, { ...member, stateId: 3 }), null, `dvije članice: ${kind}`);
    assert.equal(resolveOfferDenial(kind, federation, foreign), null);
    assert.equal(resolveOfferDenial(kind, member, { ...federation, stateId: 8 }), null, 'tuđa konfederacija je druga država');
  }
  assert.equal(resolveOfferDenial('ultimatum', member, federation), null, 'ultimatum nije sporazum');
});

test('server odbija ponudu u oba smjera, a nezavisnoj drzavi i drugoj clanici prolazi', async () => {
  const game = await createGame();
  for (const [fromStateId, toStateId] of [[game.serbia, game.federation], [game.federation, game.serbia]]) {
    for (const kind of KINDS) {
      await assert.rejects(
        createDiplomacyOffer(game.id, { fromStateId, toStateId, kind, terms: termsOf(kind) }),
        (error) => error.code === 'diplomacy_restricted' && /prava i obaveze/.test(error.message)
      );
    }
  }
  assert.equal((await listPendingOffers(game.id)).length, 0);
  const limits = await loadStateDiplomacyLimits(game.id, game.serbia);
  assert.deepEqual(limits.internalStateIds, [game.federation]);
  assert.deepEqual(Object.keys(limits.denials[game.federation]).sort(), [...KINDS].sort());
  const federal = await loadStateDiplomacyLimits(game.id, game.federation);
  assert.ok(federal.internalStateIds.includes(game.serbia) && federal.internalStateIds.includes(game.croatia));
  assert.ok(!federal.internalStateIds.includes(game.bulgaria));

  for (const [fromStateId, toStateId] of [[game.serbia, game.bulgaria], [game.federation, game.bulgaria], [game.serbia, game.croatia]]) {
    assert.ok(await createDiplomacyOffer(game.id, { fromStateId, toStateId, kind: 'non_aggression', terms: termsOf('non_aggression') }));
  }
});

test('zatecena ponuda: ne moze se prihvatiti, povlaci se pri pokretanju servera i u obracunu, ostale cekaju', async () => {
  const game = await createGame();
  const incoming = await pendingOffer(game, game.serbia, game.federation);
  const independent = await pendingOffer(game, game.bulgaria, game.federation);
  const siblings = await pendingOffer(game, game.serbia, game.croatia, 'trade');
  const ultimatum = await insertOffer(game.id, {
    kind: 'ultimatum', fromStateId: game.federation, toStateId: game.serbia, terms: { demand: 'money', amount: 1 }, createdTurn: 0, deadlineTurn: 20
  });
  await assert.rejects(answerDiplomacyOffer(game.id, incoming, 'accept'), /prava i obaveze/);

  await initializeDatabase();
  const withdrawn = await findOffer(game.id, incoming);
  assert.deepEqual([withdrawn.status, withdrawn.resolvedTurn], ['withdrawn', 0]);
  assert.match(withdrawn.resultNote, /prava i obaveze/);

  const outgoing = await pendingOffer(game, game.federation, game.croatia, 'alliance');
  await applyDiplomacyTurn(game.id, { turnNumber: 1 });
  assert.deepEqual([await statusOf(game, outgoing), (await findOffer(game.id, outgoing)).resolvedTurn], ['withdrawn', 1]);
  assert.deepEqual((await listPendingOffers(game.id)).map((offer) => offer.id), [independent, siblings, ultimatum]);
  assert.equal(await answerDiplomacyOffer(game.id, independent, 'accept'), independent, 'ponuda nezavisne države i dalje radi');
});

test('prijem u konfederaciju povlaci ponudu poslatu prije prijema', async () => {
  const game = await createGame();
  await deleteConfederationMember(game.id, game.croatia);
  const offer = await createDiplomacyOffer(game.id, {
    fromStateId: game.croatia, toStateId: game.federation, kind: 'non_aggression', terms: termsOf('non_aggression')
  });
  await insertConfederationMember(game.id, game.federation, game.croatia, 10);
  assert.equal(await statusOf(game, offer), 'withdrawn');
});

test('AI ministar ne predlaze sporazum svojoj konfederaciji ni clanicama, a nezavisnoj drzavi predlaze', async () => {
  const game = await createGame();
  const params = { ...normalizeMandateParams('foreign.treaties', {}), proposeTreaties: true, sendUltimatums: false };
  const proposalOf = async (stateId) => (await TREATY_HANDLER.plan(await loadPremierWorld(game.id, stateId), params, 1))
    .actions.find((action) => action.type === 'propose') ?? null;
  await run('DELETE FROM simulation_relations WHERE simulation_id = ?;', [game.id]);
  await setRelationValue(game.id, game.serbia, game.federation, 95, 0);

  assert.equal(await proposalOf(game.serbia), null, 'članica konfederaciji');
  assert.equal(await proposalOf(game.federation), null, 'konfederacija članici');
  await setRelationValue(game.id, game.serbia, game.bulgaria, 60, 0);
  assert.equal((await proposalOf(game.serbia)).toStateId, game.bulgaria);

  await deleteConfederationMember(game.id, game.serbia);
  assert.equal((await proposalOf(game.serbia)).toStateId, game.federation, 'poslije izlaska su dvije države');
});

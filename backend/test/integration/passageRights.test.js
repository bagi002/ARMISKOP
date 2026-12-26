import assert from 'node:assert/strict';
import test from 'node:test';
import { decidePassageOffer, pickTreatyProposal, resolvePassageInterest, resolvePassageNeed } from '../../../shared/government/index.js';
import {
  createSimulation, createState, createWarRecord, removeTemporaryDatabase
} from '../helpers/warBattleTestHarness.js';

const { loadPassageContext } = await import('../../src/services/foreign/passageContext.js');

// REQ-SW-773 (Issue #146): 1 trazi prolaz od 2, a 3 je iza drzave 2.
const requester = (extra = {}) => ({ ownStates: new Set([1]), enemies: new Set(), allies: new Set(), warTargetId: null, exileHostId: null, ...extra });
const owner = (extra = {}) => ({ stateId: 2, neighbors: new Set([1, 3]), sameNation: false, ...extra });

test('prolaz je potreban samo u ratu, uz plan rata ili u egzilu', () => {
  assert.equal(resolvePassageNeed(requester(), owner()), null);
  assert.deepEqual(resolvePassageNeed(requester({ enemies: new Set([3]) }), owner()).targets, [3]);
  assert.match(resolvePassageNeed(requester({ warTargetId: 3 }), owner()).reason, /priprema rata/);
  assert.equal(resolvePassageNeed(requester({ enemies: new Set([4]) }), owner()), null, 'drzava ne vodi do neprijatelja');
  assert.equal(resolvePassageNeed(requester({ enemies: new Set([3]) }), owner({ neighbors: new Set([3]) })), null, 'nema zajednicke granice');
  assert.equal(resolvePassageNeed(requester({ enemies: new Set([3]), allies: new Set([2]) }), owner()), null, 'savez vec daje prolaz');
  const exile = requester({ exileHostId: 9 });
  assert.deepEqual(resolvePassageNeed(exile, owner({ sameNation: true })).targets, [9]);
  assert.equal(resolvePassageNeed(exile, owner()), null);
});

test('prolaz se daje samo uz dobar odnos i sopstveni interes', () => {
  const relationOf = (left, right) => (right === 3 ? -50 : 0);
  const us = { stateId: 2, enemies: new Set(), sameNation: false };
  const interest = resolvePassageInterest({ owner: us, targets: [3], relationOf });
  assert.match(interest, /los odnos/);
  assert.equal(resolvePassageInterest({ owner: us, targets: [4], relationOf }), null);
  const need = { reason: 'rat', targets: [3] };
  assert.equal(decidePassageOffer(60, 50, { need, interest }).accept, true);
  assert.equal(decidePassageOffer(45, 50, { need, interest }).accept, false, 'marza ne vazi za prolaz');
  assert.equal(decidePassageOffer(90, 50, { need }).accept, false);
  assert.equal(decidePassageOffer(90, 50, { interest }).accept, false);
  assert.equal(decidePassageOffer(90, 50, { need, interest, targetsAlly: true }).accept, false);
});

test('ministar predlaze prolaz samo kada je potreban', () => {
  const params = { nonAggressionRelation: 20, tradeRelation: 30, passageRelation: 50, allianceRelation: 75, acceptMargin: 10 };
  const candidate = { stateId: 2, name: 'B', relation: 70, blockedKinds: new Set(['non_aggression', 'trade']), sharesBorder: true };
  assert.equal(pickTreatyProposal([candidate], params), null);
  assert.equal(pickTreatyProposal([{ ...candidate, passageNeed: 'rat' }], params).kind, 'passage');
  assert.equal(pickTreatyProposal([{ ...candidate, blockedKinds: new Set(), passageNeed: 'rat' }], params).kind, 'passage');
});

test('odluka o ponudi koristi stvarne ratove, saveze i smjer prolaza', async () => {
  const id = await createSimulation(`Prolaz-${Date.now()}`);
  const [asker, giver, enemy] = [await createState(id, 'A', 100), await createState(id, 'B', 100), await createState(id, 'C', 100)];
  const neighbors = new Map([[asker, [giver]], [giver, [asker, enemy]], [enemy, [giver]]]);
  const context = async (stateId, enemies, relations, treaties = []) => loadPassageContext({
    simulationId: id, stateId, treaties, enemies: new Set(enemies),
    neighborsOf: (other) => new Set(neighbors.get(other)), relationOf: (left, right) => relations[right] ?? 0
  });
  const offer = { fromStateId: asker, terms: { direction: 'mutual' } };
  const params = { passageRelation: 50 };
  const friendly = { [asker]: 70, [enemy]: -60 };
  assert.match((await (await context(giver, [], friendly)).decideOffer(offer, params)).reason, /nije vojno potreban/);

  await createWarRecord(id, { name: 'Rat', sideAParticipantIds: [asker], sideBParticipantIds: [enemy] });
  assert.equal((await (await context(giver, [], friendly)).decideOffer(offer, params)).accept, true);
  assert.match((await (await context(giver, [], { [asker]: 70 })).decideOffer(offer, params)).reason, /nemamo interes/);
  const alliance = [{ kind: 'alliance', stateAId: giver, stateBId: enemy }];
  assert.match((await (await context(giver, [], friendly, alliance)).decideOffer(offer, params)).reason, /saveznika/);
  const gift = { fromStateId: giver, terms: { direction: 'to_receiver' } };
  assert.equal((await (await context(asker, [enemy], { [giver]: 70 })).decideOffer(gift, params)).accept, true);
});

test.after(removeTemporaryDatabase);

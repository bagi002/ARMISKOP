import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canSendFrom,
  resolveOfferActions,
  resolveOfferTone,
  resolveTreatyCancelState
} from '../../../frontend/src/utils/diplomacyAccessUi.js';

// Diplomatija u UI za vlasnika drzave (REQ-SW-576).
const gm = { canUseGmTools: true, ownsState: () => true };
const ana = { canUseGmTools: false, ownsState: (id) => id === 1 };

test('ponuda: primalac odgovara, posiljalac povlaci, GM sve', () => {
  const toAna = { status: 'pending', kind: 'trade', fromStateId: 2, toStateId: 1 };
  assert.deepEqual(resolveOfferActions(toAna, ana), { accept: true, reject: true, withdraw: false });
  const fromAna = { ...toAna, fromStateId: 1, toStateId: 2 };
  assert.deepEqual(resolveOfferActions(fromAna, ana), { accept: false, reject: false, withdraw: true });
  assert.deepEqual(resolveOfferActions({ ...fromAna, kind: 'alliance_call' }, ana).withdraw, false);
  assert.deepEqual(resolveOfferActions(toAna, gm), { accept: true, reject: true, withdraw: true });
  assert.deepEqual(resolveOfferActions({ ...toAna, status: 'accepted' }, gm), { accept: false, reject: false, withdraw: false });
});

test('raskid saveza: samo moja strana, GM u ime izabrane strane', () => {
  const alliance = { status: 'active', kind: 'alliance', noticeTurn: null, stateAId: 2, stateBId: 1 };
  assert.equal(resolveTreatyCancelState(alliance, ana), 1);
  assert.equal(resolveTreatyCancelState(alliance, ana, 2), 1);
  assert.equal(resolveTreatyCancelState({ ...alliance, stateBId: 3 }, ana), null);
  assert.equal(resolveTreatyCancelState(alliance, gm), 2);
  assert.equal(resolveTreatyCancelState(alliance, gm, 1), 1);
  assert.equal(resolveTreatyCancelState({ ...alliance, noticeTurn: 4 }, gm), null);
  assert.equal(resolveTreatyCancelState({ ...alliance, kind: 'trade' }, gm), null);
});

test('slanje ponude i boje statusa', () => {
  assert.equal(canSendFrom(1, ana), true);
  assert.equal(canSendFrom(2, ana), false);
  assert.equal(canSendFrom(2, gm), true);
  assert.equal(resolveOfferTone('pending'), 'gold');
  assert.equal(resolveOfferTone('rejected'), 'red');
  assert.equal(resolveOfferTone('nepoznat'), 'neutral');
});

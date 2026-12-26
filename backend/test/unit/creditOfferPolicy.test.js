import test from 'node:test';
import assert from 'node:assert/strict';
import { pickCreditTarget } from '../../../shared/government/creditOfferPolicy.js';

// REQ-SW-674: jedna ponuda kredita po primaocu, bez lavine ponuda u istom potezu.
const needy = [
  { id: 1, name: 'Igrac', relation: 60, need: 50000 },
  { id: 2, name: 'Druga', relation: 30, need: 20000 }
];
const offer = (borrowerId, lenderId, createdTurn, status = 'pending') => ({
  status, createdTurn, payload: { borrowerId, lenderId }
});

test('drugi zajmodavac u istom potezu ne nudi istoj drzavi', () => {
  const first = pickCreditTarget({ needy, lenderId: 10, turnNumber: 20 });
  assert.equal(first.target.id, 1);
  const second = pickCreditTarget({ needy, lenderId: 11, turnNumber: 20, offers: [offer(1, 10, 20)] });
  assert.equal(second.target.id, 2, 'ide sljedecoj drzavi u manjku');
  const third = pickCreditTarget({ needy, lenderId: 12, turnNumber: 20, offers: [offer(1, 10, 20), offer(2, 11, 20)] });
  assert.equal(third.target, null);
  assert.equal(third.blocked.length, 2);
});

test('pauza posle ponude i duza pauza zajmodavcu kog je drzava odbila', () => {
  assert.equal(pickCreditTarget({ needy: [needy[0]], lenderId: 11, turnNumber: 22, offers: [offer(1, 10, 20, 'rejected')] }).target, null);
  assert.equal(pickCreditTarget({ needy: [needy[0]], lenderId: 11, turnNumber: 25, offers: [offer(1, 10, 20, 'rejected')] }).target.id, 1);
  const refused = pickCreditTarget({ needy: [needy[0]], lenderId: 10, turnNumber: 25, offers: [offer(1, 10, 20, 'rejected')] });
  assert.equal(refused.target, null);
  assert.match(refused.blocked[0].reason, /odbila/);
});

test('drzava koja vec trazi kredit ne dobija ponudu', () => {
  const result = pickCreditTarget({ needy: [needy[0]], lenderId: 10, turnNumber: 20, openRequests: [{ payload: { borrowerId: 1 } }] });
  assert.equal(result.target, null);
});

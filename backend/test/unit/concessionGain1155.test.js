import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveConcession, rightsStanceDelta } from '../../../shared/confederation/concessionGainPolicy.js';

// REQ-SW-1517 (#1155): ustupak KF popravlja odnos srazmjerno onome što se daje, i kad ga republika nije tražila.
const strict = { contributionPercent: 90, unAllowed: false, armyAllowed: false, armyLimit: null, weaponLimits: null, universityControl: 'federal', foreignAutonomy: 'none' };
const change = (patch) => resolveConcession(strict, { ...strict, ...patch });

test('veći ustupak donosi veći odnos', () => {
  assert.equal(change({ contributionPercent: 85 }).relationDelta, 5);
  assert.equal(change({ contributionPercent: 60 }).relationDelta, 30);
  assert.equal(change({ unAllowed: true }).relationDelta, 10);
  assert.equal(change({ universityControl: 'guided' }).relationDelta, 3);
  assert.equal(change({ universityControl: 'autonomous', foreignAutonomy: 'full' }).relationDelta, 12);
  const army = (armyLimit) => change({ armyAllowed: true, armyLimit }).relationDelta;
  assert.ok(army(1000) < army(5000) && army(5000) < army(null));
});

test('ustupak u koracima vrijedi isto kao odjednom', () => {
  let state = strict;
  let balance = 0;
  let sum = 0;
  for (const contributionPercent of [80, 70, 65, 60]) {
    const after = { ...state, contributionPercent };
    const step = resolveConcession(state, after, { balance });
    sum += step.relationDelta;
    balance = step.balance;
    state = after;
  }
  assert.equal(sum, 30);
});

test('podizanje pa spuštanje doprinosa ne donosi odnos, a povlačenje datog ga vraća', () => {
  const raised = resolveConcession(strict, { ...strict, contributionPercent: 100 });
  assert.deepEqual([raised.relationDelta, raised.balance], [0, -10]);
  const back = resolveConcession({ ...strict, contributionPercent: 100 }, strict, { balance: raised.balance });
  assert.deepEqual([back.relationDelta, back.balance], [0, 0]);
  const given = change({ contributionPercent: 70 });
  assert.equal(resolveConcession({ ...strict, contributionPercent: 70 }, strict, { balance: given.balance }).relationDelta, -20);
});

test('na zahtjev vrijedi isti račun, ali bar 3', () => {
  const answer = (patch) => resolveConcession(strict, { ...strict, ...patch }, { isDemanded: true });
  assert.equal(answer({ contributionPercent: 89 }).relationDelta, 3);
  assert.equal(answer({ contributionPercent: 80 }).relationDelta, 10);
  assert.deepEqual([answer({}).isConcession, answer({}).relationDelta], [false, 0]);
});

test('stav prati prava, a uključi-isključi ne skuplja pomak', () => {
  const free = { ...strict, unAllowed: true, armyAllowed: true };
  const given = rightsStanceDelta(strict, free);
  const taken = rightsStanceDelta(free, strict);
  assert.ok(given.powerBias > 0 && given.independenceDesire < 0);
  assert.deepEqual([given.powerBias + taken.powerBias, given.independenceDesire + taken.independenceDesire], [0, 0]);
  assert.equal(rightsStanceDelta(strict, { ...strict, contributionPercent: 10 }), null);
});

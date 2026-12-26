import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRightsAnswerDetail, describeAnswerChange, describeAnswerDecline } from '../../../shared/confederation/index.js';

// Pregledan odgovor KF na predlog clanice (REQ-SW-852, Issue #336).
const before = { contributionPercent: 20, unAllowed: false, armyAllowed: true, armyLimit: 20000, universityControl: 'guided' };

test('djelimicno prihvacen predlog: dato prije -> poslije i odbijeno', () => {
  const request = { contributionPercent: 15, rules: { ...before, unAllowed: true, universityControl: 'autonomous' } };
  const after = { ...before, contributionPercent: 17, universityControl: 'autonomous' };
  const detail = buildRightsAnswerDetail({ outcome: 'confirmed', request, before, after });
  assert.equal(detail.headline, 'Predlog prihvaćen djelimično');
  assert.deepEqual(detail.granted.map(describeAnswerChange), [
    'Doprinos KF: 20% -> 17% (tražio si 15%)',
    'Univerziteti: Smjernice KF -> Autonomija univerziteta'
  ]);
  assert.deepEqual(detail.declined.map(describeAnswerDecline), ['Članstvo u UN: ostaje zabranjeno (tražio si dozvoljeno)']);
});

test('prihvacen u cjelini i odbijen predlog', () => {
  const request = { contributionPercent: 18, rules: null };
  const accepted = buildRightsAnswerDetail({ outcome: 'confirmed', request, before, after: { ...before, contributionPercent: 18 } });
  assert.equal(accepted.headline, 'Predlog prihvaćen u cjelini');
  assert.equal(accepted.declined.length, 0);
  const rejected = buildRightsAnswerDetail({ outcome: 'rejected', request, before, after: before });
  assert.equal(rejected.headline, 'Predlog odbijen');
  assert.deepEqual(rejected.granted, []);
  assert.deepEqual(rejected.declined.map(describeAnswerDecline), ['Doprinos KF: ostaje 20% (tražio si 18%)']);
});

test('bez slike prije odgovora ostaje samo ishod i trazeno', () => {
  const detail = buildRightsAnswerDetail({ outcome: 'expired', request: { contributionPercent: 15, rules: null } });
  assert.equal(detail.headline, 'Predlog je istekao bez odgovora');
  assert.deepEqual(detail.asked, ['doprinos 15%']);
});

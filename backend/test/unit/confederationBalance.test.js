import assert from 'node:assert/strict';
import test from 'node:test';
import { assessMemberClimate, decideRightsDemand } from '../../../shared/confederation/confederationBalancePolicy.js';

test('klima masovno jace republike po biasu', () => {
  const climate = assessMemberClimate([
    { powerBias: -30, independenceDesire: 45 },
    { powerBias: -20, independenceDesire: 40 },
    { powerBias: 10, independenceDesire: 10 }
  ]);
  assert.equal(climate.massRepublic, true);
  assert.equal(climate.massConfederation, false);
});

test('KF odbija sira prava pri jacoj KF klimi', () => {
  const verdict = decideRightsDemand({
    relation: 55,
    request: { rules: { armyAllowed: true, armyLimit: null } },
    memberStances: [
      { powerBias: 30 },
      { powerBias: 25 },
      { powerBias: 20 }
    ]
  }, { confederationRelation: 50 });
  assert.equal(verdict.accept, false);
  assert.match(verdict.reason, /prava republike/);
});

// REQ-SW-745: klima clanica mijenja otpor KF (masa republika = manje otpora).
test('masovna teznja republikama olaksava ustupak', () => {
  // Ostvariv zahtjev (REQ-SW-851): 4 p.p., da ustupak ne bude manji od pola trazenog (REQ-SW-833).
  const input = { relation: 40, request: { contributionPercent: 91 }, currentContribution: 95 };
  const republics = decideRightsDemand({ ...input, memberStances: [{ powerBias: -30 }, { powerBias: -25 }, { powerBias: -20 }] }, { confederationRelation: 50 });
  const kf = decideRightsDemand({ ...input, memberStances: [{ powerBias: 30 }, { powerBias: 25 }, { powerBias: 20 }] }, { confederationRelation: 50 });
  assert.equal(republics.accept, true, republics.reason);
  assert.ok(republics.bargaining.willingness > kf.bargaining.willingness);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { assessMemberClimate, decideRightsDemand } from '../../shared/confederation/confederationBalancePolicy.js';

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

test('masovna teznja republikama olaksava vojnicki ustupak', () => {
  const verdict = decideRightsDemand({
    relation: 40,
    request: { rules: { armyAllowed: true, armyLimit: null } },
    memberStances: [
      { powerBias: -30 },
      { powerBias: -25 },
      { powerBias: -20 }
    ]
  }, { confederationRelation: 50 });
  assert.equal(verdict.accept, true);
});

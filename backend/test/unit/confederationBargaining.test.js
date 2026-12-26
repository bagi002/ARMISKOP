import assert from 'node:assert/strict';
import test from 'node:test';
import { assessBargaining, memberAspiration } from '../../../shared/confederation/bargainingPolicy.js';
import { decideIndependenceResponse } from '../../../shared/confederation/independencePolicy.js';

// Pregovaracka moc clanice i spremnost KF (REQ-SW-745, Issue #87).
const OPEN = { powerBias: -20, independenceDesire: 55 };

test('snaga, teznja i los odnos dizu moc clanice', () => {
  const base = assessBargaining({ relation: 0, stance: OPEN, strength: 50 });
  assert.ok(assessBargaining({ relation: 0, stance: OPEN, strength: 90 }).power > base.power);
  assert.ok(assessBargaining({ relation: -30, stance: OPEN, strength: 50 }).power > base.power);
  assert.ok(memberAspiration({ powerBias: -40, independenceDesire: 80 }) > memberAspiration(OPEN));
  assert.equal(memberAspiration({ powerBias: 50, independenceDesire: 10 }), 0);
});

test('prosjecna clanica sa neutralnim odnosom ne dobija nista; dobra volja vazi samo uz dobar odnos', () => {
  assert.equal(assessBargaining({ relation: 0, stance: {}, strength: 50 }).tier, 'none');
  const loyal = { powerBias: 30, independenceDesire: 10 };
  assert.equal(assessBargaining({ relation: 0, stance: loyal, strength: 50 }).tier, 'none');
  assert.equal(assessBargaining({ relation: 60, stance: loyal, strength: 50 }).tier, 'budget');
});

test('prijetnja izlaskom pomaze samo srazmjerno snazi i namjeri', () => {
  const input = { relation: -10, stance: { powerBias: -30, independenceDesire: 70 }, secessionRisk: true, secessionIntent: 1 };
  const strong = assessBargaining({ ...input, strength: 90 });
  const weak = assessBargaining({ ...input, strength: 10 });
  assert.ok(strong.threat > weak.threat);
  assert.equal(strong.tier, 'army');
  assert.equal(weak.tier, 'none');
});

test('vec dati ustupci dizu otpor KF', () => {
  const input = { relation: -5, stance: OPEN, strength: 80 };
  const fresh = assessBargaining({ ...input, currentContribution: 95, currentRules: { armyAllowed: false } });
  const conceded = assessBargaining({
    ...input, currentContribution: 40, currentRules: { armyAllowed: true, armyLimit: 1500 }, armyCap: 1500
  });
  assert.ok(conceded.resistance > fresh.resistance);
  assert.ok(conceded.willingness < fresh.willingness);
});

test('KF se nezavisnosti opire jace: rat vec ispod -10, jaka clanica gura ka miru', () => {
  const params = { independencePassageTurns: 6, independenceSplitPercent: 20 };
  assert.equal(decideIndependenceResponse({ relation: -20 }, params).response, 'war');
  assert.equal(decideIndependenceResponse({ relation: -5 }, params).response, 'peaceful');
  assert.equal(decideIndependenceResponse({ relation: -20, warThresholdShift: -15 }, params).response, 'peaceful');
});

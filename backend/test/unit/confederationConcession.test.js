import assert from 'node:assert/strict';
import test from 'node:test';
import { decideRightsDemand } from '../../../shared/confederation/confederationBalancePolicy.js';
import { buildConcessionCounter, resolveArmyCap } from '../../../shared/confederation/concessionPolicy.js';

// Postepeni ustupci KF (REQ-SW-744, Issue #83): brojevi iz partije 253, potez 88 (JNA ~10.500 vojnika).
const JNA = 10477;
const NO_ARMY = { unAllowed: false, armyAllowed: false, armyLimit: null };
const AI_DEMAND = { contributionPercent: 10, rules: { unAllowed: false, armyAllowed: true, armyLimit: null } };
const CLIMATE = [
  { powerBias: 5, independenceDesire: 50 },
  { powerBias: -30, independenceDesire: 60 },
  { powerBias: -27, independenceDesire: 48 },
  { powerBias: -7, independenceDesire: 46 }
];

function decide(input) {
  return decideRightsDemand({
    memberStances: CLIMATE, leaveRelation: -20, currentRules: NO_ARMY, confederationSoldiers: JNA, ...input
  }, { confederationRelation: 50 });
}

test('opstanak KF: Hrvatska (zelja 60%) dobija mali korak, ne 53% i 5.000 vojnika', () => {
  const verdict = decide({
    relation: -10, request: AI_DEMAND, currentContribution: 95,
    memberPowerBias: -30, memberIndependenceDesire: 60, memberStrength: 60
  });
  assert.equal(verdict.accept, true);
  assert.match(verdict.reason, /opstanak KF/);
  assert.ok(verdict.counter.contributionPercent >= 87, String(verdict.counter.contributionPercent));
  assert.equal(verdict.counter.rules.armyAllowed, true);
  assert.ok(verdict.counter.rules.armyLimit <= JNA * 0.06, String(verdict.counter.rules.armyLimit));
  assert.equal(verdict.counter.rules.unAllowed, false);
});

test('jaka clanica (Srbija, snaga 94) dobija bar mali budzetski ustupak bez vojske', () => {
  const verdict = decide({
    // Ostvariv zahtjev (REQ-SW-851): KF daje cijeli budzet, vojsku ne, pa je udio tacno pola (REQ-SW-833).
    relation: -8, request: { contributionPercent: 84, rules: { unAllowed: false, armyAllowed: true, armyLimit: 500 } },
    currentContribution: 88, memberPowerBias: 5, memberIndependenceDesire: 50, memberStrength: 94
  });
  assert.equal(verdict.accept, true, verdict.reason);
  assert.ok(verdict.counter.contributionPercent < 88 && verdict.counter.contributionPercent >= 84);
  assert.equal(verdict.counter.rules.armyAllowed, false);
});

test('slaba clanica ispod praga i dalje dobija odbijanje', () => {
  const verdict = decide({
    relation: -13, request: AI_DEMAND, currentContribution: 95,
    memberPowerBias: -27, memberIndependenceDesire: 48, memberStrength: 22
  });
  assert.equal(verdict.accept, false);
});

test('vojska raste u koracima i nikad ne prelazi plafon (15% vojske KF)', () => {
  const cap = resolveArmyCap(JNA);
  assert.equal(cap, 1500);
  let rules = NO_ARMY;
  for (let round = 0; round < 10; round += 1) {
    const counter = buildConcessionCounter(AI_DEMAND, { currentContribution: 95, currentRules: rules, confederationSoldiers: JNA, scale: 1 });
    assert.ok(counter.rules.armyLimit <= cap);
    assert.notEqual(counter.rules.armyLimit, null);
    rules = counter.rules;
  }
  assert.equal(rules.armyLimit, cap);
});

test('kontra nikad ne daje UN, ne oduzima dato pravo i ne prelazi trazeno', () => {
  const counter = buildConcessionCounter(
    { contributionPercent: 93, rules: { unAllowed: true, armyAllowed: true, armyLimit: 200 } },
    { currentContribution: 95, currentRules: { unAllowed: true, armyAllowed: false }, confederationSoldiers: JNA, scale: 1 }
  );
  assert.equal(counter.contributionPercent, 93);
  assert.equal(counter.rules.unAllowed, true);
  assert.equal(counter.rules.armyLimit, 200);
  const noUn = buildConcessionCounter({ rules: { unAllowed: true, armyAllowed: false } }, { currentRules: NO_ARMY });
  assert.equal(noUn.rules.unAllowed, false);
});

test('bez podatka o vojsci KF koristi se rezervna osnova (10.000)', () => {
  const counter = buildConcessionCounter(AI_DEMAND, { currentContribution: 95, currentRules: NO_ARMY, scale: 0 });
  assert.equal(counter.rules.armyLimit, 200);
  assert.equal(counter.contributionPercent, 93);
});

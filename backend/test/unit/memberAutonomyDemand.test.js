import assert from 'node:assert/strict';
import test from 'node:test';
import { decideRightsDemand } from '../../../shared/confederation/confederationBalancePolicy.js';
import { assessMemberLeverage, resolveMemberLeaveFloor } from '../../../shared/confederation/memberLeveragePolicy.js';
import { planConfederation } from '../../../shared/government/index.js';

// Autonomija nije izlazak (REQ-SW-741, Issue #61): brojevi su iz partije 253, potezi 40 i 48.
// Ostvariv zahtjev republike bez separatizma (REQ-SW-851): 4 p.p. nizi doprinos, bez nove vojske.
function demandFrom(currentContribution) {
  return { contributionPercent: currentContribution - 4, rules: { unAllowed: false, armyAllowed: false, armyLimit: null } };
}
const CLIMATE = [
  { powerBias: -10, independenceDesire: 25 },
  { powerBias: -30, independenceDesire: 50 },
  { powerBias: 25, independenceDesire: 10 },
  { powerBias: 25, independenceDesire: 23 },
  { powerBias: 35, independenceDesire: 5 },
  { powerBias: 20, independenceDesire: 10 }
];

function decide({ relation, powerBias, independenceDesire, strength, currentContribution = 95 }) {
  return decideRightsDemand({
    relation,
    request: demandFrom(currentContribution),
    currentContribution,
    memberPowerBias: powerBias,
    memberIndependenceDesire: independenceDesire,
    memberStrength: strength,
    memberStances: CLIMATE,
    leaveRelation: -20
  }, { confederationRelation: 50 });
}

function plan(stance, relation, strength = 63) {
  return planConfederation({
    membership: { name: 'SFRJ', relation, contributionPercent: 95, ...stance, strength },
    candidates: [],
    pendingJoin: false
  }, { leaveRelation: -20, leaveForKinState: false }).action;
}

// REQ-SW-744: jaka clanica ispod praga dobija samo mali budzetski ustupak, bez vojske i bez "opstanka KF".
test('Hrvatska 1970 i 1972 (zelja 50% / 47%): KF ne daje ustupke radi opstanka', () => {
  const in1970 = decide({ relation: -3, powerBias: -30, independenceDesire: 50, strength: 63 });
  assert.doesNotMatch(in1970.reason, /opstanak KF/);
  assert.equal(in1970.accept, true, in1970.reason);
  assert.ok(in1970.counter.contributionPercent >= 90, String(in1970.counter.contributionPercent));
  assert.equal(in1970.counter.rules.armyAllowed, false);
  // Doprinos je vec 53%: vec dati ustupci dizu otpor KF (REQ-SW-745).
  const in1972 = decide({ relation: -2, powerBias: -27, independenceDesire: 47, strength: 63, currentContribution: 53 });
  assert.doesNotMatch(in1972.reason, /opstanak KF/);
  assert.equal(in1972.accept, false, in1972.reason);
});

test('isti ishod kao Slovenija u istom potezu', () => {
  assert.equal(decide({ relation: -4, powerBias: -10, independenceDesire: 25, strength: 23 }).accept, false);
});

test('odbijena clanica koja trazi autonomiju ne proglasava nezavisnost prije leaveRelation', () => {
  const autonomy = { powerBias: -30, independenceDesire: 50 };
  assert.equal(resolveMemberLeaveFloor({ stance: autonomy, strength: 63 }), -20);
  assert.equal(plan(autonomy, -9), null);
  assert.equal(plan(autonomy, -21), 'declare_independence');
});

test('prelaz je postepen, a separatisticka clanica zadrzava stari prag i ustupke', () => {
  const floors = [45, 50, 55, 60, 65, 70].map((independenceDesire) => resolveMemberLeaveFloor({
    stance: { powerBias: -30, independenceDesire }, strength: 63
  }));
  floors.slice(1).forEach((floor, index) => {
    assert.ok(floor >= floors[index], String(floors));
    assert.ok(floor - floors[index] <= 8, String(floors));
  });
  const separatist = { powerBias: -40, independenceDesire: 75 };
  // -20 + 18 (zelja) + 8 (republika) + 1 (snaga)
  assert.equal(resolveMemberLeaveFloor({ stance: separatist, strength: 63 }), 7);
  assert.ok(assessMemberLeverage({ stance: separatist, strength: 63 }).leaveFloorBoost > 0);
  assert.match(decide({ relation: 5, ...separatist, strength: 63 }).reason, /opstanak KF/);
});

test('pri zaista losem odnosu KF i dalje popusta i clanici bez separatizma', () => {
  const verdict = decide({ relation: -16, powerBias: -10, independenceDesire: 40, strength: 50 });
  assert.equal(verdict.accept, true);
  assert.match(verdict.reason, /opstanak KF/);
});

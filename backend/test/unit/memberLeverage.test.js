import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assessMemberLeverage,
  computeMemberStrength,
  resolveMemberLeaveFloor
} from '../../../shared/confederation/memberLeveragePolicy.js';
import {
  buildMemberStrengthContext,
  computeMemberStrengthBreakdown
} from '../../../shared/confederation/memberStrengthPolicy.js';
import { assessBargaining } from '../../../shared/confederation/bargainingPolicy.js';
import { decideRightsDemand } from '../../../shared/confederation/confederationBalancePolicy.js';
import { decideIndependenceResponse } from '../../../shared/confederation/independencePolicy.js';
import { planConfederation } from '../../../shared/government/index.js';

// Uticaj powerBias + independenceDesire + snage clanice na KF (REQ-SW-671).
const SEPARATIST = { powerBias: -40, independenceDesire: 80 };
const LOYAL = { powerBias: 35, independenceDesire: 10 };

const ctx = (list) => buildMemberStrengthContext(list);

test('snaga: samo prema ostalim clanicama (ne prema vojsci KF entiteta)', () => {
  // Dvije jednake clanice bez vojske -> neutralno 50.
  const equal = { population: 100, soldiers: 0 };
  assert.equal(computeMemberStrength(equal, ctx([equal, equal])), 50);
  // RS jaca od FBiH stanovnistvom i vojskom medju clanicama -> visoka snaga.
  const rs = { population: 300, soldiers: 8000 };
  const fbih = { population: 100, soldiers: 2000 };
  assert.ok(computeMemberStrength(rs, ctx([rs, fbih])) >= 75);
  // Manja clanica sa malo vojnika medju clanicama -> niska snaga (KF vojska se ne gleda).
  const small = { population: 50, soldiers: 500 };
  const big = { population: 350, soldiers: 9500 };
  assert.ok(computeMemberStrength(small, ctx([small, big])) <= 25);
});

test('snaga: prihod, BDP, univerziteti i teritorija ulaze u snagu (REQ-SW-685)', () => {
  const base = { population: 100, soldiers: 1000 };
  const rich = { ...base, turnIncome: 900, gdpPerCapita: 9, universities: 6, territory: 30000 };
  const poor = { ...base, turnIncome: 100, gdpPerCapita: 1, universities: 0, territory: 10000 };
  const context = ctx([rich, poor]);
  const richView = computeMemberStrengthBreakdown(rich, context);
  assert.ok(richView.strength > 65);
  assert.ok(computeMemberStrength(poor, context) < 35);
  const keys = richView.factors.map((factor) => factor.key);
  ['population', 'soldiers', 'turnIncome', 'territory', 'gdpPerCapita', 'universities']
    .forEach((key) => assert.ok(keys.includes(key), key));
  // Faktor bez podataka kod svih clanica se preskace (ne vuce ka 50).
  assert.ok(!computeMemberStrengthBreakdown(base, ctx([base, base])).factors.some((factor) => factor.key === 'universities'));
});

test('jaka separatisticka: KF popusta i sklonija je miru; slaba separatisticka: cvrsto i rat', () => {
  const strong = assessMemberLeverage({ stance: SEPARATIST, strength: 85 });
  const weak = assessMemberLeverage({ stance: SEPARATIST, strength: 15 });
  const bargain = (strength) => assessBargaining({ relation: -5, stance: SEPARATIST, strength });
  assert.ok(bargain(85).willingness > 0);
  assert.ok(bargain(15).willingness < 0);
  assert.ok(strong.leaveFloorBoost > weak.leaveFloorBoost);
  assert.ok(strong.warThresholdShift < 0);
  assert.ok(weak.warThresholdShift > 0);
  assert.ok(weak.yearlyRelationDrift < 0);
});

test('slaba lojalna: stroza prava; lojalna dobija bolji odnos KF', () => {
  const weakLoyal = assessMemberLeverage({ stance: LOYAL, strength: 15 });
  assert.equal(assessBargaining({ relation: 0, stance: LOYAL, strength: 15 }).tier, 'none');
  assert.ok(weakLoyal.yearlyRelationDrift > 0);
});

test('decideRightsDemand: ista prava, razlicita snaga daje razlicit ishod', () => {
  const base = {
    relation: 55,
    request: { rules: { armyAllowed: true, armyLimit: null } },
    memberPowerBias: SEPARATIST.powerBias,
    memberIndependenceDesire: SEPARATIST.independenceDesire,
    memberStances: [SEPARATIST, LOYAL],
    leaveRelation: -20
  };
  const strong = decideRightsDemand({ ...base, memberStrength: 90 }, { confederationRelation: 50 });
  const weak = decideRightsDemand({ ...base, memberStrength: 10 }, { confederationRelation: 50 });
  assert.equal(strong.accept, true);
  assert.equal(weak.accept, false);
  assert.match(weak.reason, /čvrst stav/);
});

test('decideRightsDemand: jaka separatisticka clanica ranije aktivira opstanak KF', () => {
  const input = {
    relation: 12,
    request: { contributionPercent: 30 },
    memberPowerBias: SEPARATIST.powerBias,
    memberIndependenceDesire: SEPARATIST.independenceDesire,
    memberStances: [SEPARATIST],
    leaveRelation: -20,
    currentContribution: 50
  };
  assert.match(decideRightsDemand({ ...input, memberStrength: 90 }, { confederationRelation: 50 }).reason, /opstanak/);
  assert.equal(decideRightsDemand({ ...input, memberStrength: 10 }, { confederationRelation: 50 }).accept, false);
});

test('nezavisnost: pomak praga rata mijenja odgovor KF', () => {
  const params = { warRelationThreshold: -30, independencePassageTurns: 6, independenceSplitPercent: 20 };
  assert.equal(decideIndependenceResponse({ relation: -25, warThresholdShift: 10 }, params).response, 'war');
  assert.equal(decideIndependenceResponse({ relation: -35, warThresholdShift: -10 }, params).response, 'peaceful');
});

test('planConfederation: jaca separatisticka clanica napusta pri boljem odnosu', () => {
  const floorStrong = resolveMemberLeaveFloor({ stance: SEPARATIST, strength: 90, leaveRelation: -20 });
  const floorWeak = resolveMemberLeaveFloor({ stance: SEPARATIST, strength: 10, leaveRelation: -20 });
  assert.ok(floorStrong > floorWeak);
  const relation = Math.round((floorStrong + floorWeak) / 2);
  const plan = (strength) => planConfederation({
    membership: { name: 'RS', relation, contributionPercent: 50, ...SEPARATIST, strength },
    candidates: [],
    pendingJoin: false
  }, { leaveRelation: -20, leaveForKinState: false });
  assert.equal(plan(90).action, 'declare_independence');
  assert.equal(plan(10).action, null);
});

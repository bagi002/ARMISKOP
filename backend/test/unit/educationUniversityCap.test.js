import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EDUCATION_DIRECTIVE_POLICY, planMinistry, resolveShortageCapMultiplier, resolveUniversityCap, summarizeLaborMarket
} from '../../../shared/government/index.js';

// Issue #29 / REQ-SW-747: ogranicenje po univerzitetu raste pri manjku radnika; poruka pokazuje zbir.
const labor = (unemployed, residents = 10000) => summarizeLaborMarket([
  { employed: residents - unemployed, unemployed, jobCapacity: residents - unemployed }
]);

function directive(extra = {}) {
  return EDUCATION_DIRECTIVE_POLICY.normalize({
    enabled: true, style: 'developer', budgetSharePercent: 100, investSurplus: false, maxPerUniversity: 200000, ...extra
  });
}

test('mnozilac ogranicenja: x1 iznad i na pragu manjka, do x2 na 0,5% i ispod', () => {
  const rules = directive();
  assert.equal(resolveShortageCapMultiplier(labor(400), rules), 1, '4% je iznad praga 3%');
  assert.equal(resolveShortageCapMultiplier(labor(300), rules), 1, 'tačno na pragu');
  assert.ok(Math.abs(resolveShortageCapMultiplier(labor(100), rules) - 1.8) < 1e-9, '1%: 1 + 2/2.5');
  assert.equal(resolveShortageCapMultiplier(labor(50), rules), 2);
  assert.equal(resolveShortageCapMultiplier(labor(4), rules), 2);
  assert.equal(resolveUniversityCap(rules, labor(100)), 360000);
  assert.equal(resolveUniversityCap(directive({ maxPerUniversity: 0 }), labor(0)), 0, 'bez ograničenja ostaje bez');
  assert.equal(resolveShortageCapMultiplier(summarizeLaborMarket([]), rules), 1, 'država bez stanovnika');
});

function city(unemployed) {
  return {
    id: 1, name: 'Beograd', population: 10000, isOccupied: false, ownSharePercent: 100,
    employed: 10000 - unemployed, unemployed, jobCapacity: 10000 - unemployed,
    universities: [{ id: 1, name: 'UB', xp: 0, level: 1 }]
  };
}

test('drugi nivo istog univerziteta: blokiran uz zbir u poruci, prolazi kada fali radnika', () => {
  const rules = () => directive({ maxPerUniversity: 1000 });
  const slack = planMinistry('education', { pot: 5000000, upkeep: 0, cities: [city(2000)] }, rules());
  const levels = slack.actions.filter((action) => action.type === 'invest').length;
  assert.equal(levels, 1, 'bez manjka radnika: jedan pun nivo preko ograničenja');

  const tight = planMinistry('education', { pot: 5000000, upkeep: 0, cities: [city(20)] }, rules());
  const message = tight.skipped.find((entry) => entry.text.includes('ukupno'));
  assert.ok(message, JSON.stringify(tight.skipped));
  assert.match(message.text, /već uloženo .* ukupno .* više od ograničenja po univerzitetu 2\.000 EUR \(podignuto zbog manjka radnika sa 1\.000 EUR\)/);
});

test('pri manjku radnika isti univerzitet moze dobiti jos jedan nivo u potezu', () => {
  const rules = () => directive({ maxPerUniversity: 100000 });
  const count = (plan) => plan.actions.filter((action) => action.type === 'invest' && action.universityId === 1).length;
  const slack = planMinistry('education', { pot: 5000000, upkeep: 0, cities: [city(2000)] }, rules());
  const tight = planMinistry('education', { pot: 5000000, upkeep: 0, cities: [city(20)] }, rules());
  assert.ok(count(tight) > count(slack), `${count(tight)} vs ${count(slack)}`);
  const spent = tight.actions.filter((action) => action.universityId === 1).reduce((sum, action) => sum + action.cost, 0);
  assert.ok(spent <= 200000 + 1e-6 || count(tight) === 1, 'ne više od podignutog ograničenja (osim prvog punog nivoa)');
});

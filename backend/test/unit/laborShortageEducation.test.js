import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EDUCATION_DIRECTIVE_POLICY, planMinistry, resolveNeededSkillWeights, resolveRationalizationFactor, summarizeLaborMarket,
  laborZeroUnemployment
} from '../../../shared/government/index.js';

// REQ-SW-522: racionalizacija i ulaganje u univerzitete prema trzistu rada.
function city(id, { employed, unemployed, jobCapacity, universities = [] }) {
  return {
    id, name: `Grad ${id}`, stateId: 1, population: employed + unemployed, isOccupied: false, ownSharePercent: 100,
    employed, unemployed, jobCapacity, universities
  };
}

const uni = (id, level) => ({ id, name: `Uni ${id}`, xp: 0, level });

function directive() {
  return EDUCATION_DIRECTIVE_POLICY.normalize({ enabled: true, style: 'balanced', budgetSharePercent: 100, investSurplus: false, maxPerUniversity: 0 });
}

test('racionalizacija se gasi uz nezaposlenost; 0% je najjaci signal (REQ-SW-553)', () => {
  const high = summarizeLaborMarket([city(1, { employed: 800, unemployed: 200, jobCapacity: 800 })]);
  const low = summarizeLaborMarket([city(1, { employed: 990, unemployed: 10, jobCapacity: 990 })]);
  const zero = summarizeLaborMarket([city(1, { employed: 1000, unemployed: 0, jobCapacity: 1000 })]);
  const shortage = summarizeLaborMarket([city(1, { employed: 1000, unemployed: 0, jobCapacity: 1250 })]);
  assert.equal(resolveRationalizationFactor(high, 5), 0);
  // Pun signal do 0,5% (Issue #21): 1% od praga 5% -> (1 - 0.5/4.5) x 2.
  assert.ok(Math.abs(resolveRationalizationFactor(low, 5) - 2 * (1 - 0.5 / 4.5)) < 1e-9);
  assert.equal(resolveRationalizationFactor(zero, 5), 2, '0% nezaposlenosti = pun maksimum');
  assert.equal(resolveRationalizationFactor(shortage, 5), 2);
  assert.equal(resolveRationalizationFactor(high, 0), 1, 'prag 0 iskljucuje uticaj');
});

// Issue #21: stope 0,04% i 0,5% daju najjaci signal, stopa odmah iznad 0,5% ne; stvarna stopa ostaje.
test('najjaci signal manjka radnika vazi do 0,5% nezaposlenosti', () => {
  const rounding = summarizeLaborMarket([city(1, { employed: 9996, unemployed: 4, jobCapacity: 10500 })]);
  const half = summarizeLaborMarket([city(1, { employed: 995, unemployed: 5, jobCapacity: 995 })]);
  const above = summarizeLaborMarket([city(1, { employed: 9949, unemployed: 51, jobCapacity: 9949 })]);
  const empty = summarizeLaborMarket([]);
  assert.ok(Math.abs(rounding.unemploymentPercent - 0.04) < 1e-9, 'stvarna stopa ostaje 0,04%');
  assert.equal(laborZeroUnemployment(rounding), true);
  assert.equal(laborZeroUnemployment(half), true);
  assert.equal(laborZeroUnemployment(above), false);
  assert.equal(laborZeroUnemployment(empty), false, 'drzava bez stanovnika ostaje iskljucena');
  assert.equal(resolveRationalizationFactor(rounding, 5), 2);
  assert.equal(resolveRationalizationFactor(half, 5), 2);
  assert.ok(resolveRationalizationFactor(above, 5) < 2);
  assert.equal(resolveRationalizationFactor(rounding, 0), 1, 'iskljucen uticaj racionalizacije ostaje iskljucen');
});

test('usmjerenje univerziteta na 0% nezaposlenosti stavlja cijeli profil na racionalizaciju', () => {
  const params = { minWeight: 1 };
  const flooded = resolveNeededSkillWeights({}, 10, params, { rationalizationFactor: 0 });
  const zeroJobless = resolveNeededSkillWeights({}, 10, params, { rationalizationFactor: 2 });
  assert.equal(flooded.rationalization, 1);
  assert.equal(zeroJobless.rationalization, 10);
  assert.equal(zeroJobless.productivity, 1);
  assert.equal(zeroJobless.development, 1);
  assert.equal(zeroJobless.maintenance, 1);
});

test('bez nezaposlenih ministar obrazovanja dize univerzitete preko praga vise diplomaca', () => {
  const cities = [city(1, { employed: 50000, unemployed: 100, jobCapacity: 52000, universities: [uni(1, 10)] })];
  const plan = planMinistry('education', { pot: 5000000, upkeep: 0, cities }, directive());
  const labor = plan.actions.filter((action) => action.goal === 'labor_shortage');
  assert.ok(labor.length > 0);
  assert.ok(labor.every((action) => action.goalLabel === 'Manjak radnika'));
  assert.ok(labor.some((action) => action.levelAfter > 10));
});

test('nezaposlenost 0% trosi kasu na univerzitete (najjaci signal, REQ-SW-553)', () => {
  const cities = [city(1, { employed: 50000, unemployed: 0, jobCapacity: 50000, universities: [uni(1, 10)] })];
  const plan = planMinistry('education', { pot: 5000000, upkeep: 0, cities }, directive());
  const labor = plan.actions.filter((action) => action.goal === 'labor_shortage');
  assert.ok(labor.length > 0);
  assert.ok(labor.some((action) => action.levelAfter > 10));
  assert.ok(plan.spent > 0);
});

test('uz nezaposlenost cilj manjka radnika ne trosi novac', () => {
  const cities = [city(1, { employed: 40000, unemployed: 10000, jobCapacity: 40000, universities: [uni(1, 10)] })];
  const plan = planMinistry('education', { pot: 5000000, upkeep: 0, cities }, directive());
  assert.equal(plan.actions.filter((action) => action.goal === 'labor_shortage').length, 0);
  assert.ok(plan.skipped.some((entry) => entry.goal === 'labor_shortage' && entry.text.includes('20.0%')));
});

test('sacuvan mandat bez novog cilja dobija ga ukljucenog po svom stilu', () => {
  const stored = { enabled: true, style: 'balanced', goals: [{ key: 'keep_level', enabled: true }] };
  const keeper = { enabled: true, style: 'keeper', goals: [{ key: 'keep_level', enabled: true }] };
  const goalOf = (value) => EDUCATION_DIRECTIVE_POLICY.normalize(value).goals.find((goal) => goal.key === 'labor_shortage');
  assert.equal(goalOf(stored).enabled, true);
  assert.equal(goalOf(keeper).enabled, false);
});

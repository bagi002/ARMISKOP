import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EDUCATION_DIRECTIVE_POLICY, SURPLUS_GOAL, planMinistry
} from '../../../shared/government/index.js';

// REQ-SW-727: ministar obrazovanja stedi za novi univerzitet umjesto da trosi kasu na visak.

function city(id, name, population, universities = []) {
  return {
    id, name, population, isOccupied: false, ownSharePercent: 100,
    employed: Math.floor(population * 0.4), unemployed: Math.floor(population * 0.1),
    jobCapacity: Math.floor(population * 0.4), universities
  };
}

function uni(id, name, level = 5, xp = 500) {
  return { id, name, xp, level };
}

function educationDirective(extra = {}) {
  return EDUCATION_DIRECTIVE_POLICY.normalize({
    enabled: true,
    style: 'developer',
    budgetSharePercent: 100,
    investSurplus: true,
    maxPerUniversity: 200000,
    ...extra
  });
}

test('kada kasa ne stize za novi univerzitet, ministar ne trosi visak i javlja Stedi za', () => {
  const cities = [
    city(1, 'Beograd', 800000, [uni(1, 'UB')]),
    city(2, 'Sarajevo', 200000, [])
  ];
  const pot = 114000;
  const plan = planMinistry('education', { pot, upkeep: 0, cities }, educationDirective());
  assert.ok(plan.saveForUniversity, 'očekivana rezervacija za univerzitet');
  assert.equal(plan.saveForUniversity.cityName, 'Sarajevo');
  assert.equal(plan.saveForUniversity.cost, 150000);
  assert.ok(plan.remaining > 0, 'ostatak kase ostaje za sljedeće poteze');
  assert.equal(plan.actions.filter((action) => action.goal === SURPLUS_GOAL).length, 0);
  assert.ok(plan.skipped.some((entry) => entry.goal === 'new_university'
    && entry.text.includes('Štedi za univerzitet u gradu Sarajevo')
    && entry.text.includes('od 150.000 EUR')));
  assert.equal(plan.actions.filter((action) => action.type === 'build').length, 0);
});

test('cuvanje nivoa i dalje radi dok se stedi za univerzitet', () => {
  // Uni blizu pada nivoa 2: prag za nivo 2 je 100, KEEP=0.985 → treba xp >= ceil(100/0.985) ≈ 102
  const cities = [
    city(1, 'Beograd', 800000, [uni(1, 'UB', 2, 100)]),
    city(2, 'Sarajevo', 150000, [])
  ];
  const plan = planMinistry('education', { pot: 114000, upkeep: 0, cities }, educationDirective());
  assert.ok(plan.saveForUniversity);
  assert.ok(plan.actions.some((action) => action.goal === 'keep_level'));
  assert.ok(plan.spent > 0);
  assert.ok(plan.remaining + plan.spent <= plan.available + 1e-6);
});

test('kada ima dovoljno novca, gradi univerzitet umjesto stednje', () => {
  const cities = [
    city(1, 'Beograd', 800000, [uni(1, 'UB')]),
    city(2, 'Sarajevo', 200000, [])
  ];
  const plan = planMinistry('education', { pot: 200000, upkeep: 0, cities }, educationDirective({
    goals: [
      { key: 'keep_level', enabled: true },
      { key: 'new_university', enabled: true, threshold: 30000 },
      { key: 'more_graduates', enabled: false },
      { key: 'finish_level', enabled: false },
      { key: 'labor_shortage', enabled: false }
    ]
  }));
  assert.equal(plan.saveForUniversity, null);
  assert.ok(plan.actions.some((action) => action.type === 'build' && action.cityName === 'Sarajevo'));
});

// Issue #25: savezni ministar smije sagraditi prvi univerzitet clanice ciji su gradovi ispod praga.
function memberCity(id, name, population, stateId, universities = []) {
  return { ...city(id, name, population, universities), stateId };
}

test('savezni ministar gradi prvi univerzitet clanice bez univerziteta i ispod praga stanovnistva', () => {
  const cities = [
    memberCity(1, 'Beograd', 800000, 10, [uni(1, 'UB')]),
    memberCity(2, 'Zagreb', 600000, 11, [uni(2, 'UZ')]),
    memberCity(3, 'Novi Sad', 40000, 10),
    memberCity(4, 'Sarajevo', 19352, 12),
    memberCity(5, 'Zenica', 9000, 12)
  ];
  const rich = planMinistry('education', { pot: 400000, upkeep: 0, cities }, educationDirective());
  const builds = rich.actions.filter((action) => action.type === 'build');
  assert.equal(builds.length, 1);
  assert.equal(builds[0].cityName, 'Sarajevo', 'članica bez univerziteta ima prednost pred drugim gradom iznad praga');

  const poor = planMinistry('education', { pot: 100000, upkeep: 0, cities }, educationDirective());
  assert.equal(poor.saveForUniversity?.cityName, 'Sarajevo');
});

test('clanica koja vec ima univerzitet ne dobija drugi ispod praga', () => {
  const cities = [
    memberCity(1, 'Beograd', 800000, 10, [uni(1, 'UB')]),
    memberCity(2, 'Niš', 25000, 10)
  ];
  const plan = planMinistry('education', { pot: 400000, upkeep: 0, cities }, educationDirective());
  assert.equal(plan.actions.filter((action) => action.type === 'build').length, 0);
  assert.equal(plan.saveForUniversity, null);
});

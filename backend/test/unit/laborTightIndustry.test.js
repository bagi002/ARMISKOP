import test from 'node:test';
import assert from 'node:assert/strict';
import { BUDGET_KEYS } from '../../../shared/economy/index.js';
import {
  INDUSTRY_DIRECTIVE_POLICY, INFRASTRUCTURE_DIRECTIVE_POLICY, SURPLUS_GOAL, keepSpentFromPlan,
  planIdleInvestTransfers, planMinisterTuning, planMinistry, planStateBudget, summarizeLaborMarket
} from '../../../shared/government/index.js';

// REQ-SW-1121: pri niskoj nezaposlenosti industrija ne siri kapacitet; premijer prebacuje stilove;
// zaglavljeni novac ide obrazovanju, industrija ne prima priliv viska.
function city(id, { employed, unemployed, jobCapacity, factories = [] }) {
  return {
    id, name: `Grad ${id}`, population: employed + unemployed, isOccupied: false, ownSharePercent: 100,
    employed, unemployed, jobCapacity,
    factories: factories.map((factory, index) => ({
      id: index + 1, name: `F${index}`, xp: 0, level: factory.level ?? 2,
      engineerEffects: {}, xpPointCost: 200, decayReduction: 0
    }))
  };
}

function industryDirective(extra = {}) {
  return INDUSTRY_DIRECTIVE_POLICY.normalize({
    enabled: true, style: 'balanced', budgetSharePercent: 100, investSurplus: true, maxPerFactory: 0, maxNewFactoryCost: 1e9, ...extra
  });
}

test('pri zategnutom trzistu industrija cuva nivoe i ne trosi visak na rast', () => {
  const cities = [city(1, { employed: 50000, unemployed: 50, jobCapacity: 52000, factories: [{ level: 3 }, { level: 2 }] })];
  const plan = planMinistry('industry', { pot: 2000000, cities }, industryDirective());
  assert.ok(plan.actions.every((action) => action.goal === 'keep_level'));
  assert.equal(plan.actions.filter((action) => action.goal === SURPLUS_GOAL).length, 0);
  assert.ok(plan.skipped.some((entry) => entry.goal === 'best_return' && entry.text.includes('zategnuto')));
  assert.ok(plan.skipped.some((entry) => entry.goal === SURPLUS_GOAL));
  assert.ok(plan.spent < 200000, `samo cuvanje, spent=${Math.round(plan.spent)}`);
});

test('pri visokoj nezaposlenosti industrija i dalje ulaze visak', () => {
  const cities = [city(1, { employed: 30000, unemployed: 20000, jobCapacity: 30000, factories: [{ level: 2 }] })];
  const plan = planMinistry('industry', { pot: 2000000, cities }, industryDirective());
  assert.ok(plan.actions.some((action) => action.goal === SURPLUS_GOAL || action.goal === 'employment' || action.goal === 'best_return'));
  assert.ok(plan.spent > 100000);
});

test('pri zategnutom trzistu industrija oznacava idleCash za prenos kase', () => {
  const cities = [city(1, { employed: 50000, unemployed: 50, jobCapacity: 52000, factories: [{ level: 3 }] })];
  const plan = planMinistry('industry', { pot: 2000000, cities }, industryDirective());
  assert.equal(plan.idleCash, true);
  assert.equal(plan.laborTight, true);
  assert.ok(keepSpentFromPlan(plan) >= 0);
});

test('zaglavljeni visak industrije ide obrazovanju', () => {
  const { actions } = planIdleInvestTransfers({
    balances: { industry: 1_100_000, education: 100_000, infrastructure: 200_000 },
    mandatoryNext: { industry: 0, education: 0, infrastructure: 0 },
    labels: { industry: 'Industrija', education: 'Obrazovanje', infrastructure: 'Infrastruktura' },
    keepSpentByKey: { industry: 40_000 },
    idleKeys: ['industry']
  });
  const total = actions.reduce((sum, action) => sum + action.amount, 0);
  assert.equal(total, 1_100_000 - 40_000 * 2);
  assert.deepEqual(actions.map((action) => action.to), ['education']);
});

test('infrastruktura sa ciljem 90 trosi kasu na rast umjesto da staje na 50', () => {
  const cities = [
    { id: 1, name: 'Bukurest', population: 162876, infrastructure: 60, isOccupied: false, ownSharePercent: 100 },
    { id: 2, name: 'Kluz', population: 101710, infrastructure: 54, isOccupied: false, ownSharePercent: 100 },
    { id: 3, name: 'Temisvar', population: 82460, infrastructure: 56, isOccupied: false, ownSharePercent: 100 },
    { id: 4, name: 'Jasi', population: 72150, infrastructure: 60, isOccupied: false, ownSharePercent: 100 },
    { id: 5, name: 'Konstanca', population: 61126, infrastructure: 62, isOccupied: false, ownSharePercent: 100 },
    { id: 6, name: 'Brasov', population: 57545, infrastructure: 69, isOccupied: false, ownSharePercent: 100 },
    { id: 7, name: 'Krajova', population: 53299, infrastructure: 83, isOccupied: false, ownSharePercent: 100 },
    { id: 8, name: 'Galac', population: 52154, infrastructure: 93, isOccupied: false, ownSharePercent: 100 }
  ];
  const low = INFRASTRUCTURE_DIRECTIVE_POLICY.normalize({
    enabled: true, style: 'builder', budgetSharePercent: 100, investSurplus: true, maxPerCity: 150000,
    goals: [
      { key: 'keep_level', enabled: true },
      { key: 'raise_low', enabled: true, threshold: 50 },
      { key: 'births', enabled: true, threshold: 120 }
    ]
  });
  const high = INFRASTRUCTURE_DIRECTIVE_POLICY.normalize({
    ...low,
    goals: low.goals.map((goal) => (
      goal.key === 'raise_low' ? { ...goal, threshold: 90 }
        : goal.key === 'births' ? { ...goal, threshold: 130 }
          : goal
    ))
  });
  const pot = 1_100_000;
  const stuck = planMinistry('infrastructure', { pot, cities }, low);
  const growing = planMinistry('infrastructure', { pot, cities }, high);
  // Obje varijante trose cijelu kasu; tolerancija za zaokruzivanje.
  assert.ok(growing.spent > stuck.spent - 1, `rast ${Math.round(growing.spent)} > stari prag ${Math.round(stuck.spent)}`);
  assert.ok(growing.actions.some((action) => action.goal === 'raise_low'));
  assert.ok(growing.spent > 700_000, `milion u kasi treba trositi na rast: ${Math.round(growing.spent)}`);
});

test('premijer racuna raise_low/births po prosjeku infrastrukture, ne fiksnom pragu', () => {
  const stale = INFRASTRUCTURE_DIRECTIVE_POLICY.normalize({
    enabled: true, style: 'builder',
    goals: [
      { key: 'keep_level', enabled: true },
      { key: 'raise_low', enabled: true, threshold: 50 },
      { key: 'births', enabled: true, threshold: 100 }
    ]
  });
  const posts = [{
    post: 'infrastructure',
    options: [{
      key: 'infrastructure.build', label: 'Ulaganje', enabled: true, needsConfirmation: false,
      directiveMinistry: 'infrastructure', params: stale
    }]
  }];
  const weak = { count: 8, min: 54, avg: 67, max: 93 };
  const strong = { count: 5, min: 90, avg: 105, max: 130 };
  const weakPlan = planMinisterTuning(
    { posts, profile: 'developmental', infrastructure: weak },
    { enableOptions: false, tuneByProfile: true }
  );
  const strongPlan = planMinisterTuning(
    { posts, profile: 'developmental', infrastructure: strong },
    { enableOptions: false, tuneByProfile: true }
  );
  const thresh = (plan) => {
    const goals = plan.actions.find((action) => action.optionKey === 'infrastructure.build')?.params?.goals ?? [];
    return {
      raise: goals.find((goal) => goal.key === 'raise_low')?.threshold,
      births: goals.find((goal) => goal.key === 'births')?.threshold
    };
  };
  const weakT = thresh(weakPlan);
  const strongT = thresh(strongPlan);
  assert.equal(weakT.raise, 95);
  assert.equal(weakT.births, 135);
  assert.ok(strongT.raise > weakT.raise, `jaci prosjek -> visi cilj (${strongT.raise} > ${weakT.raise})`);
  assert.ok(strongT.births > weakT.births);
  assert.ok(weakPlan.notes.some((note) => note.includes('po obrascu') && note.includes('67')));
});

test('industrija bez invests ne prima priliv preko zelja — ide obrazovanju', () => {
  const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
  const plan = planStateBudget({
    cycleTurns: 4, expectedIncome: 25000, profile: 'balanced', shares: { ...zero, industry: 40, education: 20, infrastructure: 20, military: 20 },
    mandatoryNext: zero, balances: { ...zero, industry: 1_000_000 },
    proposals: {
      ...Object.fromEntries(BUDGET_KEYS.map((key) => [key, { desired: 0, reasons: [] }])),
      industry: { desired: 50_000, reasons: [], invests: false },
      education: { desired: 200_000, reasons: [], invests: true },
      infrastructure: { desired: 100_000, reasons: [], invests: true }
    }
  });
  assert.ok(plan.shares.education > plan.shares.industry, `edu=${plan.shares.education} ind=${plan.shares.industry}`);
  assert.ok(plan.shares.industry < 15, `industrija ne treba nov priliv dok ima visak: ${plan.shares.industry}`);
});

test('premijer pri zategnutom trzistu stavlja industriju na Cuvar a obrazovanje na Razvoj', () => {
  const labor = summarizeLaborMarket([city(1, { employed: 1000, unemployed: 10, jobCapacity: 1100, factories: [] })]);
  const posts = [{
    post: 'industry',
    options: [{
      key: 'industry.invest', label: 'Ulaganje', enabled: true, needsConfirmation: false, directiveMinistry: 'industry',
      params: INDUSTRY_DIRECTIVE_POLICY.normalize({ enabled: true, style: 'balanced' })
    }]
  }, {
    post: 'education',
    options: [{
      key: 'education.invest', label: 'Ulaganje', enabled: true, needsConfirmation: false, directiveMinistry: 'education',
      params: { enabled: true, style: 'balanced', goals: [{ key: 'keep_level', enabled: true }] }
    }]
  }];
  const { actions, notes } = planMinisterTuning({ posts, profile: 'balanced', labor }, { enableOptions: false, tuneByProfile: true });
  const byKey = Object.fromEntries(actions.map((action) => [action.optionKey, action.params.style]));
  assert.equal(byKey['industry.invest'], 'keeper');
  assert.equal(byKey['education.invest'], 'developer');
  assert.ok(notes.some((note) => note.includes('zategnuto')));
});

// REQ-SW-713/714: pri ogromnoj nezaposlenosti industrija je Zaposljavac; infrastruktura se ublazava sa Graditelja
// na Uravnotezenu, ali ne pada na Cuvara (to je gasilo infrastrukturu i pravilo obrnutu krajnost).
test('premijer pri labavom trzistu: industrija Zaposljavac, infrastruktura Uravnotezena (ne Cuvar)', () => {
  const labor = summarizeLaborMarket([city(1, {
    employed: 5000, unemployed: 45000, jobCapacity: 5000, factories: [{ level: 1 }]
  })]);
  assert.ok(labor.unemploymentPercent >= 10);
  const posts = [{
    post: 'industry',
    options: [{
      key: 'industry.invest', label: 'Ulaganje', enabled: true, needsConfirmation: false, directiveMinistry: 'industry',
      params: INDUSTRY_DIRECTIVE_POLICY.normalize({ enabled: true, style: 'profiteer' })
    }]
  }, {
    post: 'infrastructure',
    options: [{
      key: 'infrastructure.build', label: 'Ulaganje', enabled: true, needsConfirmation: false,
      directiveMinistry: 'infrastructure',
      params: INFRASTRUCTURE_DIRECTIVE_POLICY.normalize({ enabled: true, style: 'builder' })
    }]
  }];
  const { actions, notes } = planMinisterTuning(
    { posts, profile: 'economic', labor },
    { enableOptions: false, tuneByProfile: true }
  );
  const byKey = Object.fromEntries(actions.map((action) => [action.optionKey, action.params.style]));
  assert.equal(byKey['industry.invest'], 'employer');
  assert.equal(byKey['infrastructure.build'], 'balanced');
  const industryGoals = actions.find((action) => action.optionKey === 'industry.invest')?.params?.goals ?? [];
  assert.ok(industryGoals.some((goal) => goal.key === 'employment' && goal.enabled));
  assert.ok(industryGoals.some((goal) => goal.key === 'new_factory' && goal.enabled));
  assert.ok(notes.some((note) => note.includes('labavo') || note.includes('Zaposljavac')));
});

test('pri labavom trzistu priliv preko zelja ide industriji a ne infrastrukturi', () => {
  const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
  const plan = planStateBudget({
    cycleTurns: 4, expectedIncome: 100000, profile: 'economic',
    shares: { ...zero, industry: 6, infrastructure: 82, military: 12 },
    mandatoryNext: zero, balances: zero,
    proposals: {
      ...Object.fromEntries(BUDGET_KEYS.map((key) => [key, { desired: 0, reasons: [], invests: false }])),
      industry: { desired: 300_000, reasons: ['zaposljavanje'], invests: true },
      infrastructure: { desired: 20_000, reasons: ['samo cuvanje'], invests: false },
      military: { desired: 50_000, reasons: [], invests: false }
    }
  });
  assert.ok(plan.shares.industry > plan.shares.infrastructure,
    `industrija ${plan.shares.industry}% treba > infrastruktura ${plan.shares.infrastructure}%`);
  assert.ok(plan.shares.infrastructure < 25, `infra ne smije gutati priliv: ${plan.shares.infrastructure}%`);
});

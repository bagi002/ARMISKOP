import assert from 'node:assert/strict';
import test from 'node:test';
import { BUDGET_KEYS } from '../../../shared/economy/index.js';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { MINISTRY_DIRECTIVES, SURPLUS_GOAL, SURPLUS_TURN_SHARE, planMinistry, planStateBudget } from '../../../shared/government/index.js';
import { planArmyBudgets, resolveArmsRace } from '../../../shared/military/index.js';

// Ulaganje viska kase ministara (REQ-SW-506) i vodstvo vojske (REQ-SW-507).
const keeperOf = (ministry, extra = {}) => {
  const base = MINISTRY_DIRECTIVES[ministry].policy.defaultDirective();
  return { ...base, enabled: true, budgetSharePercent: 100, goals: base.goals.map((goal) => ({ ...goal, enabled: goal.key === 'keep_level' })), ...extra };
};
const city = (id, population, extra = {}) => ({
  id, name: `Grad ${id}`, population, unemploymentPercent: 40, infrastructure: 40, isOccupied: false, ownSharePercent: 100, ...extra
});
const factory = (id) => ({ id, name: `Fabrika ${id}`, xp: 104, level: 2, engineerEffects: {}, xpPointCost: 300, decayReduction: 0 });
const surplusCost = (plan) => plan.actions.filter((action) => action.goal === SURPLUS_GOAL).reduce((sum, action) => sum + action.cost, 0);

test('ministar industrije posle ciljeva ulaze visak, najvise udio kase po potezu', () => {
  const cities = [city(1, 300000, { factories: [factory(1), factory(2)] }), city(2, 150000, { factories: [] })];
  const pot = 2000000;
  const plan = planMinistry('industry', { pot, cities }, keeperOf('industry'));
  const spent = surplusCost(plan);
  assert.ok(spent > 0);
  assert.ok(spent <= pot * SURPLUS_TURN_SHARE + 1);
  assert.ok(plan.actions.some((action) => action.goal === SURPLUS_GOAL && action.goalLabel === 'Ulaganje viška'));
  const off = planMinistry('industry', { pot, cities }, keeperOf('industry', { investSurplus: false }));
  assert.equal(surplusCost(off), 0);
});

test('industrija prvo cuva postojece fabrike i kada je gradnja prva u starom mandatu', () => {
  const cities = [city(1, 30000, { factories: [{ ...factory(1), xp: 100 }] }), city(2, 20000, { factories: [] })];
  const build = { key: 'new_factory', enabled: true, threshold: 10 };
  const keep = { key: 'keep_level', enabled: true };
  const directive = keeperOf('industry', { investSurplus: false, goals: [build, keep] });

  const plan = (pot, goals = directive.goals) => planMinistry('industry', { pot, cities }, { ...directive, goals });
  assert.deepEqual(plan(60000).actions.map((action) => action.goal), ['keep_level']);
  assert.ok(plan(0).skipped.some((entry) => entry.goal === 'keep_level'));
  assert.deepEqual(plan(60000, [build, { ...keep, enabled: false }]).actions.map((action) => action.goal), ['new_factory']);
});

test('ministri obrazovanja i infrastrukture ulazu visak kase', () => {
  const education = planMinistry('education', {
    pot: 3000000, upkeep: 0, cities: [city(1, 50000, { universities: [{ id: 1, name: 'Uni', xp: 0, level: 1 }] }), city(2, 20000, { universities: [] })]
  }, keeperOf('education'));
  assert.ok(surplusCost(education) > 0);
  const infrastructure = planMinistry('infrastructure', { pot: 1000000, cities: [city(1, 50000)] }, keeperOf('infrastructure'));
  assert.ok(surplusCost(infrastructure) > 0);
});

// REQ-SW-506/532: limity po gradu ne smiju zarobiti kasu dok su ciljevi vec ispunjeni (kao Rumunija).
test('visak infrastrukture nije zarobljen maxPerCity kada su gradovi vec iznad raise_low', () => {
  const cities = [
    city(1, 160000, { infrastructure: 60 }),
    city(2, 100000, { infrastructure: 55 }),
    city(3, 80000, { infrastructure: 54 }),
    city(4, 60000, { infrastructure: 62 })
  ];
  const pot = 1000000;
  const directive = keeperOf('infrastructure', {
    maxPerCity: 50000,
    goals: [
      { key: 'keep_level', enabled: true, threshold: null },
      { key: 'raise_low', enabled: true, threshold: 50 },
      { key: 'births', enabled: false, threshold: 120 }
    ]
  });
  const plan = planMinistry('infrastructure', { pot, cities }, directive);
  assert.ok(plan.spent > cities.length * 50000, `spent ${Math.round(plan.spent)} mora preći ${cities.length * 50000}`);
  assert.ok(surplusCost(plan) > 100000);
  assert.ok(Math.abs(surplusCost(plan) - pot * SURPLUS_TURN_SHARE) < 1, 'višak troši do 25% kase');
});

test('kasa sa viskom dobija manji udio novog priliva', () => {
  const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
  const input = {
    cycleTurns: 4, expectedIncome: 1000, profile: 'balanced', shares: Object.fromEntries(BUDGET_KEYS.map((key) => [key, 20])),
    mandatoryNext: zero, balances: { ...zero, industry: 50000 },
    proposals: Object.fromEntries(BUDGET_KEYS.map((key) => [key, { desired: 2000, reasons: [] }]))
  };
  const plan = planStateBudget(input);
  assert.ok(plan.shares.industry < plan.shares.education);
  assert.ok(plan.notes.some((note) => note.includes('višak u kasi')));
});

test('priliv preko svih zelja ide ministarstvima koja ulazu, ne vojsci', () => {
  const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
  const plan = planStateBudget({
    cycleTurns: 4, expectedIncome: 25000, profile: 'balanced', shares: { ...zero, military: 100 },
    mandatoryNext: zero, balances: zero,
    proposals: {
      ...Object.fromEntries(BUDGET_KEYS.map((key) => [key, { desired: 0, reasons: [] }])),
      military: { desired: 10000, reasons: [] },
      industry: { desired: 10000, reasons: [], invests: true },
      education: { desired: 0, reasons: [], invests: true }
    }
  });
  assert.equal(plan.shares.military, 10);
  assert.ok(plan.shares.industry > plan.shares.education);
  assert.ok(plan.shares.education >= 40);
  assert.ok(plan.notes.some((note) => note.includes('ministarstvima koja ga ulažu')));
});

test('ministar odbrane prenosi ostatak nerasporedjenog vojskama po tezini', () => {
  const army = (armyId) => ({ armyId, name: `V${armyId}`, balance: 0, obligations: 0, request: { mandatory: 0, fill: 0, growth: 0 }, atWar: false, attack: false });
  const plan = planArmyBudgets(
    { income: 100, militaryBalance: 1000, unassignedBalance: 1000, reserveCost: 0, armies: [army(1), army(2)] },
    { cycleTurns: 4, unassignedPercent: 10, warWeight: 2, attackWeight: 1.5, transferSurplus: true }
  );
  assert.deepEqual(plan.transfers.map((transfer) => transfer.amount), [450, 450]);
});

test('vodstvo dize cilj snage iznad najjaceg susjeda', () => {
  const world = {
    stateId: 1, ownStates: new Set([1]), grid: createHexGrid(4, 1), holderByCell: new Map([[0, 1], [1, 1], [2, 5], [3, 5]]),
    relations: { allies: {} }, cellCounts: new Map([[1, 2], [5, 2]]), stateArmyCount: 1,
    units: [{ stateId: 1, strength: 1000, personnel: 1000, categories: {} }, { stateId: 5, strength: 1000, personnel: 1000, categories: {} }]
  };
  const strength = (options) => resolveArmsRace(world, options).find((entry) => entry.key === 'strength');
  assert.equal(strength().gap, 0);
  assert.equal(Math.round(strength({ lead: true }).target), 1100);
  assert.ok(strength({ lead: true }).gap > 0);
});

// Issue #37 / REQ-SW-748: u fazi viska prva fabrika u gradu bez fabrike ide prije nadogradnji.
test('visak industrije prvo gradi prvu fabriku u gradu bez fabrike, pa nadogradjuje', () => {
  const cities = [
    city(1, 300000, { factories: [factory(1), factory(2)] }),
    city(2, 150000, { factories: [] }),
    city(3, 300, { factories: [] })
  ];
  const plan = planMinistry('industry', { pot: 2000000, cities }, keeperOf('industry'));
  const surplus = plan.actions.filter((action) => action.goal === SURPLUS_GOAL);
  assert.equal(surplus[0]?.type, 'build', JSON.stringify(surplus.slice(0, 3)));
  assert.equal(surplus[0].cityId, 2);
  assert.match(surplus[0].reason, /prva fabrika/);
  assert.ok(!surplus.some((action) => action.type === 'build' && action.cityId === 3), 'premalo nezaposlenih za fabriku');
  assert.ok(surplus.some((action) => action.type === 'invest'), 'ostatak viška i dalje ide u nadogradnje');
});

test('prva fabrika iz viska postuje ogranicenje cijene nove fabrike', () => {
  const cities = [city(1, 300000, { factories: [factory(1)] }), city(2, 150000, { factories: [] })];
  const plan = planMinistry('industry', { pot: 2000000, cities }, keeperOf('industry', { maxNewFactoryCost: 1 }));
  assert.ok(!plan.actions.some((action) => action.type === 'build'));
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INFRASTRUCTURE_DIRECTIVE_POLICY, planIndustryOffer, planInfrastructureOffer, planMinistry, resolveDiscount, resolveInfrastructureTargets
} from '../../../shared/government/index.js';
import { decayInfrastructure } from '../../../shared/economy/index.js';

// REQ-SW-759 (odluka vlasnika uz #1159): infrastruktura nema najvisi nivo, ulaganje zaustavlja isplativost.
const city = (id, infrastructure, population = 20000) => ({
  id, name: `Grad ${id}`, population, infrastructure, unemploymentPercent: 10, isOccupied: false, ownSharePercent: 100, costFactor: 1
});
const mandate = (style, targets = {}) => {
  const base = INFRASTRUCTURE_DIRECTIVE_POLICY.applyStyle(INFRASTRUCTURE_DIRECTIVE_POLICY.defaultDirective(), style);
  return { ...base, enabled: true, goals: base.goals.map((goal) => ({ ...goal, threshold: targets[goal.key] ?? goal.threshold })) };
};
const plan = (cities, directive, pot = 1e8) => planMinistry('infrastructure', { pot, cities }, directive);

test('ciljevi premijera prate prosjek bez gornje granice', () => {
  const low = resolveInfrastructureTargets({ count: 5, min: 100, avg: 120, max: 140 }, 'builder');
  const high = resolveInfrastructureTargets({ count: 5, min: 280, avg: 340, max: 390 }, 'builder');
  assert.ok(high.raise_low > 340 && high.births > high.raise_low && low.raise_low < high.raise_low);
});

test('svaki sljedeci poen vrijedi manje po EUR, pa ulaganje staje samo od sebe', () => {
  const offerAt = (infrastructure) => {
    const cities = [{ ...city(1, infrastructure, 100_000), factories: [{ level: 5, xp: 0, engineerEffects: {} }] }];
    return planInfrastructureOffer({
      cities, worldCities: [...cities, city(9, 60, 2_000_000)], discount: resolveDiscount(), cycleTurns: 4, budget: 1e9
    });
  };
  const perEuro = (offer) => offer.steps.map((step) => step.value / step.cost);
  const values = perEuro(offerAt(60));
  assert.ok(values.every((value, index) => index === 0 || value <= values[index - 1] + 1e-9));
  const [low, middle, high] = [60, 200, 600].map((level) => Math.max(...perEuro(offerAt(level))));
  assert.ok(middle < low * 0.7 && high < middle * 0.5, `${low} > ${middle} > ${high}`);
});

test('cuva se nivo svakog grada, i vrlo visok', () => {
  const result = plan([city(1, 240), city(2, 100)], { ...mandate('keeper'), investSurplus: false });
  assert.deepEqual(result.actions.map((action) => action.cityId).sort(), [1, 2]);
  result.actions.forEach((action) => {
    assert.ok(Math.abs(decayInfrastructure(action.levelAfter) - (action.cityId === 1 ? 240 : 100)) < 1e-6);
  });
});

test('ministar sa novcem ulaze i iznad ranijeg nivoa 150', () => {
  assert.ok(plan([city(1, 200)], mandate('builder', { births: 300 })).spent > 0);
  assert.ok(plan([city(1, 200)], mandate('balanced')).actions.some((action) => action.levelAfter > 200));
});

test('industrija: dok radnika fali ne nudi nove fabrike, jer ih ministar ne otvara', () => {
  const offerWhen = (laborTight) => planIndustryOffer({
    cities: [{ ...city(1, 60, 60_000), factories: [] }], discount: resolveDiscount(), cycleTurns: 4, budget: 1e8, laborTight
  });
  assert.ok(offerWhen(false).steps.some((step) => step.what === 'nove fabrike'));
  assert.equal(offerWhen(true).steps.length, 0);
});

test('industrija: cuvanje svih fabrika vrijedi i kad nijedna pojedinacno nije presudna', () => {
  const factories = Array.from({ length: 6 }, (_, id) => ({ id, level: 3, xp: 200, xpPointCost: 200, engineerEffects: {}, decayReduction: 0 }));
  const offer = planIndustryOffer({ cities: [{ ...city(1, 60, 20_000), factories }], discount: resolveDiscount(), cycleTurns: 4, budget: 1e8 });
  const keep = offer.steps.filter((step) => step.what === 'čuvanje nivoa fabrika');
  assert.ok(keep.length > 0, 'sve fabrike bi zajedno oslabile');
  assert.ok(offer.steps.every((step, index) => index === 0 || step.value / step.cost <= offer.steps[index - 1].value / offer.steps[index - 1].cost + 1e-9));
});

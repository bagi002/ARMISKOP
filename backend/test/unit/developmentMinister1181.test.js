import assert from 'node:assert/strict';
import test from 'node:test';
import { planDevelopmentSteps } from '../../../shared/government/developmentMinisterPolicy.js';
import { planIndustryMinister } from '../../../shared/government/industryMinisterPlanner.js';
import { planIndustryOffer } from '../../../shared/government/offers/industryOffer.js';
import { applyIndustryStyle, defaultIndustryDirective } from '../../../shared/government/industryDirectivePolicy.js';

const city = (extra = {}) => ({ id: 1, isOccupied: false, hasUniversity: true, computing: 1, techLevels: {}, developmentCompanies: [], ...extra });
const engineers = (count) => Array.from({ length: count }, () => ({ level: 6, profession: 'construction' }));

test('ministar otvara samo onoliko mjesta koliko inženjera čeka posao', () => {
  assert.deepEqual(planDevelopmentSteps([city()], []), []);
  const [first, ...rest] = planDevelopmentSteps([city()], engineers(5));
  assert.equal(first.kind, 'build');
  assert.equal(first.typeKey, 'design_bureau');
  assert.equal(first.engineers.length, 5);
  assert.equal(rest.length, 0);
});

test('slobodna mjesta postojećih kompanija troše čekaoce, a bez univerziteta se ne otvara', () => {
  const company = { id: 7, typeKey: 'design_bureau', level: 1, xp: 0, engineers: [] };
  assert.deepEqual(planDevelopmentSteps([city({ developmentCompanies: [company] })], engineers(5)), []);
  assert.deepEqual(planDevelopmentSteps([city({ hasUniversity: false })], engineers(5)), []);
});

test('planer industrije otvara kompaniju za inženjere koji čekaju i kad nema slobodnih radnika', () => {
  const cities = [{
    id: 1, name: 'Grad', population: 0, isOccupied: false, ownSharePercent: 100, factories: [], hasUniversity: true,
    computing: 1, techLevels: {}, developmentCompanies: [], waitingEngineers: engineers(5)
  }];
  const directive = { ...applyIndustryStyle(defaultIndustryDirective(), 'balanced'), enabled: true, budgetSharePercent: 100 };
  const plan = planIndustryMinister({ cities, pot: 400000, directive });
  assert.deepEqual(plan.actions.map((action) => action.type), ['build_development']);
  assert.equal(plan.actions[0].cost, 100000);
  const offer = planIndustryOffer({ cities, discount: 10, cycleTurns: 4, budget: 400000 });
  assert.ok(offer.spend.at(-1) >= 100000);
  assert.ok(offer.steps.some((step) => step.what === 'razvojne kompanije'));
});

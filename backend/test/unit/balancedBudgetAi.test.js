import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveTuning, summarizeLaborMarket } from '../../../shared/government/index.js';
import { GOAL_RUNNERS, createPlan } from '../../../shared/government/educationMinisterGoals.js';

// REQ-SW-715: stilovi ministara i prvi univerzitet; raspodjela budzeta je u valueBudgetPlan.test.js (REQ-SW-1526).
test('premijer: drzava bez univerziteta ne drzi obrazovanje na Cuvaru, labavo trziste ne gasi infrastrukturu', () => {
  const slack = summarizeLaborMarket([{ id: 1, employed: 100, unemployed: 900, jobCapacity: 100, factories: [] }]);
  const tuning = resolveTuning('militaristic', slack, 0);
  assert.equal(tuning.styles.education, 'balanced');
  assert.notEqual(resolveTuning('economic', slack, 3).styles.infrastructure, 'keeper');
  assert.equal(resolveTuning('militaristic', slack, 2).styles.education, 'keeper');
});

test('ministar obrazovanja gradi prvi univerzitet i u gradu ispod praga', () => {
  const directive = { goals: [], excludedCityIds: [], priorityCityIds: [], skipOccupied: true, maxPerUniversity: 0 };
  const cities = [{ id: 1, name: 'Mali', population: 12_000, universities: [] }, { id: 2, name: 'Manji', population: 8_000, universities: [] }];
  const plan = createPlan(cities, directive, 1_000_000);
  GOAL_RUNNERS.new_university(plan, { key: 'new_university', threshold: 30_000 });
  assert.deepEqual(plan.actions.map((action) => action.cityName), ['Mali']);
});

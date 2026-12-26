import assert from 'node:assert/strict';
import test from 'node:test';
import { MINISTRY_DIRECTIVES, planMinistry, planMinisterTuning } from '../../../shared/government/index.js';

const directiveOf = (ministry) => ({ ...MINISTRY_DIRECTIVES[ministry].policy.defaultDirective(), enabled: true });
const city = (id, population, extra = {}) => ({
  id, name: `Grad ${id}`, population, unemploymentPercent: 50, infrastructure: 40, isOccupied: false, ownSharePercent: 100, ...extra
});

test('podrazumijevani ministar industrije gradi po jednu fabriku u gradovima bez fabrika', () => {
  const cities = [city(1, 400000, { factories: [] }), city(2, 200000, { factories: [] })];
  const plan = planMinistry('industry', { pot: 400000, cities }, directiveOf('industry'));
  const builds = plan.actions.filter((action) => action.type === 'build');
  assert.deepEqual(builds.map((action) => action.cityId).sort(), [1, 2]);
});

test('podrazumijevani ministar obrazovanja gradi prvi univerzitet', () => {
  const cities = [city(1, 400000, { universities: [] })];
  const plan = planMinistry('education', { pot: 1000000, upkeep: 0, cities }, directiveOf('education'));
  assert.equal(plan.actions.filter((action) => action.type === 'build').length, 1);
  assert.ok(!plan.skipped.some((entry) => entry.text.includes('vec na nivou')));
});

test('premijer ponovo primjenjuje isti stil kada stil dobije novi cilj', () => {
  const stale = { ...directiveOf('industry'), goals: directiveOf('industry').goals.map((goal) => ({ ...goal, enabled: goal.key === 'keep_level' })) };
  const posts = [{ post: 'industry', options: [{ key: 'industry.invest', label: 'Ulaganje', enabled: true, params: stale, directiveMinistry: 'industry' }] }];
  const { actions } = planMinisterTuning({ posts, profile: 'balanced' }, { tuneByProfile: true });
  assert.equal(actions.length, 1);
  assert.ok(actions[0].params.goals.find((goal) => goal.key === 'new_factory').enabled);
});

test('nova fabrika se gradi kada dizanje nivoa prelazi ogranicenje po fabrici', () => {
  const factory = { id: 7, name: 'Mlin', xp: 104, level: 2, engineerEffects: {}, xpPointCost: 300, decayReduction: 0 };
  const cities = [city(1, 200000, { unemploymentPercent: 99, factories: [factory] })];
  const plan = planMinistry('industry', { pot: 1000000, cities }, { ...directiveOf('industry'), maxPerFactory: 50000 });
  assert.equal(plan.actions.filter((action) => action.type === 'build').length, 1);
});

test('premijer podize ogranicenja ulaganja ispod podrazumijevanih i novi udio stila', () => {
  const stale = { ...directiveOf('industry'), maxPerFactory: 50000, budgetSharePercent: 60 };
  const posts = [{ post: 'industry', options: [{ key: 'industry.invest', label: 'Ulaganje', enabled: true, params: stale, directiveMinistry: 'industry' }] }];
  const { actions } = planMinisterTuning({ posts, profile: 'balanced' }, { tuneByProfile: true });
  assert.equal(actions[0].params.maxPerFactory, 150000);
  assert.equal(actions[0].params.budgetSharePercent, 80);
});

test('ministar obrazovanja gradi najvise jedan univerzitet po potezu (REQ-SW-314/717)', () => {
  const cities = [city(1, 400000, { universities: [] }), city(2, 200000, { universities: [] }), city(3, 100000, { universities: [] })];
  const plan = planMinistry('education', { pot: 400000, upkeep: 0, cities }, directiveOf('education'));
  const builds = plan.actions.filter((action) => action.type === 'build');
  assert.equal(builds.length, 1);
  assert.equal(builds[0].cityId, 1);
});

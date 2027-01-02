import assert from 'node:assert/strict';
import test from 'node:test';
import { planDevelopmentSteps } from '../../../shared/government/developmentMinisterPolicy.js';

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

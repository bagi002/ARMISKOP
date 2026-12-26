import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCategoryRestrictions } from '../../src/models/categoryRestrictionModel.js';

test('ogranicenja iz KF, mirovnog sporazuma i UN se objedinjuju', () => {
  const rows = buildCategoryRestrictions({
    unPolicy: { isUnMember: true, marketPurchaseBan: false, blockedCategories: ['aircraft'],
      categoryLimits: [{ category: 'tanks', threshold: 50, currentValue: 60, resolutions: [{ resolutionNumber: 3, resolutionTitle: 'X' }] }] },
    rules: { confederationName: 'KF', weaponLimits: { tanks: 10, artillery: null, aircraft: 0 } },
    peaceObligations: [{ weapon_category: 'artillery', max_quantity: 5, agreement_name: 'Mir', until_month: 3, until_year: 1995 }],
    held: { tanks: 12, artillery: 2 }
  });
  assert.deepEqual(rows.map((r) => r.source).sort(), ['confederation', 'confederation', 'peace', 'un', 'un']);
  assert.equal(rows.find((r) => r.source === 'peace').limit, 5);
  assert.equal(rows.find((r) => r.category === 'aircraft' && r.source === 'confederation').kind, 'ban');
});

test('bez ogranicenja nema redova', () => {
  assert.deepEqual(buildCategoryRestrictions({ unPolicy: { isUnMember: false }, rules: null, peaceObligations: [], held: {} }), []);
});

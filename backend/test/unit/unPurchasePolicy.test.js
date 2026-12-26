import assert from 'node:assert/strict';
import test from 'node:test';
import { buildUnPurchasePolicy } from '../../src/models/unPurchasePolicyModel.js';
import {
  formatCategoryOptionLabel,
  resolveCategoryUnPurchaseStatus
} from '../../../frontend/src/utils/armyUnPurchaseLimitUi.js';

const basePolicy = { marketPurchaseBan: false, blockedCategories: [], unTaxPercent: 0, budgetFine: 0 };

function tankLimit(resolutionNumber, threshold, currentValue = 12) {
  return {
    resolutionId: resolutionNumber,
    resolutionNumber,
    resolutionTitle: `Rezolucija ${resolutionNumber}`,
    limitType: 'category_quantity_limit',
    category: 'tanks',
    threshold,
    currentValue,
    isViolated: currentValue > threshold
  };
}

test('najstroziji limit iste kategorije je obavezujuci, a sve rezolucije ostaju navedene', () => {
  const policy = buildUnPurchasePolicy({
    isUnMember: true,
    policy: basePolicy,
    limits: [
      tankLimit(1001, 30),
      tankLimit(1002, 20),
      { ...tankLimit(1003, 500), limitType: 'army_points_limit', category: null }
    ]
  });

  assert.equal(policy.categoryLimits.length, 1);
  const [limit] = policy.categoryLimits;
  assert.equal(limit.threshold, 20);
  assert.equal(limit.currentValue, 12);
  assert.equal(limit.remaining, 8);
  assert.equal(limit.isViolated, false);
  assert.deepEqual(limit.resolutions.map((entry) => entry.resolutionNumber), [1001, 1002]);
});

test('status kupovine upozorava na prekoracenje limita, a embargo ima prednost', () => {
  const policy = buildUnPurchasePolicy({ isUnMember: true, policy: basePolicy, limits: [tankLimit(1001, 20)] });

  assert.equal(resolveCategoryUnPurchaseStatus(policy, 'tanks', 8).willExceed, false);
  const exceeding = resolveCategoryUnPurchaseStatus(policy, 'tanks', 9);
  assert.equal(exceeding.kind, 'limit');
  assert.equal(exceeding.afterPurchase, 21);
  assert.equal(exceeding.willExceed, true);
  assert.equal(resolveCategoryUnPurchaseStatus(policy, 'artillery', 5).kind, 'none');
  assert.equal(formatCategoryOptionLabel({ value: 'tanks', label: 'Tenkovi' }, policy), 'Tenkovi - UN limit 20');

  const embargoed = { ...policy, blockedCategories: ['tanks'] };
  assert.equal(resolveCategoryUnPurchaseStatus(embargoed, 'tanks', 1).kind, 'embargo');
});

test('drzava van UN nema prikazan limit', () => {
  const policy = buildUnPurchasePolicy({ isUnMember: false, policy: basePolicy, limits: [] });

  assert.equal(resolveCategoryUnPurchaseStatus(policy, 'tanks', 100).kind, 'none');
  assert.equal(formatCategoryOptionLabel({ value: 'tanks', label: 'Tenkovi' }, policy), 'Tenkovi');
});

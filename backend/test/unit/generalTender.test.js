import assert from 'node:assert/strict';
import test from 'node:test';
import { applyForcePlan, planBuy, unitWeapons } from '../../../shared/military/index.js';

// Tender generala samo kada na marketu nema ponude kategorije (REQ-SW-504).
const params = { budgetSharePercent: 50, maxQuantityPerOrder: 500, useTenders: true, tenderMinQuantity: 1, tenderDeadlineTurns: 8 };

function plannedArmy(extra = {}) {
  const groups = [{ id: 1, parentId: null, type: 'unit', isDefault: false, unitType: 'infantry', personnel: 600, zone: 'active', counts: {}, capacity: null }];
  return { ...applyForcePlan({ groups, reserveCounts: {}, pendingByCategory: {}, spendable: 0 }, null), spendable: 1e9, ...extra };
}

test('bez ponude na marketu general raspisuje tender za cijeli manjak', () => {
  const buy = planBuy(plannedArmy({ offers: {} }), params);
  const tender = buy.actions.find((action) => action.kind === 'tender' && action.category === 'aircraft');
  assert.ok(tender);
  assert.equal(tender.quantity, unitWeapons('aviation').aircraft);
  assert.match(tender.reason, /na marketu nema ponude/);
});

test('ponuda koja ne pokriva cijeli manjak ne pokrece tender', () => {
  const offers = { aircraft: { productId: 9, name: 'F-5', price: 10, maxQuantity: 1 } };
  const buy = planBuy(plannedArmy({ offers }), params);
  assert.ok(buy.actions.some((action) => action.kind === 'buy' && action.category === 'aircraft' && action.quantity === 1));
  assert.ok(!buy.actions.some((action) => action.kind === 'tender' && action.category === 'aircraft'));
});

test('otvoren tender kategorije se ne ponavlja', () => {
  const buy = planBuy(plannedArmy({ offers: {}, openTenderCategories: ['aircraft'] }), params);
  assert.ok(!buy.actions.some((action) => action.kind === 'tender' && action.category === 'aircraft'));
  assert.ok(buy.skipped.some((text) => /aircraft: .*tender je već otvoren/.test(text)));
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { isProductWithdrawn, resolveWithdrawnTurn } from '../../src/companies/productionPlanPolicy.js';

test('povuceni proizvod: status prodaje withdrawn/unavailable ili faza archived', () => {
  assert.equal(isProductWithdrawn({ phase: 'archived', salesStatus: 'withdrawn' }), true);
  assert.equal(isProductWithdrawn({ phase: 'clearance', salesStatus: 'withdrawn' }), true);
  assert.equal(isProductWithdrawn({ phase: 'clearance', salesStatus: 'clearance' }), false);
  assert.equal(isProductWithdrawn({ phase: 'maturity', salesStatus: 'unavailable' }), true);
  assert.equal(isProductWithdrawn({ phase: 'maturity', salesStatus: 'regular' }), false);
});

test('potez povlacenja se upisuje pri prvom povlacenju i brise pri povratku u ponudu', () => {
  assert.equal(resolveWithdrawnTurn({ withdrawn: true, previousTurn: null, currentTurn: 12 }), 12);
  assert.equal(resolveWithdrawnTurn({ withdrawn: true, previousTurn: 9, currentTurn: 12 }), 9);
  assert.equal(resolveWithdrawnTurn({ withdrawn: false, previousTurn: 9, currentTurn: 12 }), null);
});

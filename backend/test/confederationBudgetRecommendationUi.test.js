import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGET_REQUEST_RULES_NOTE, describeCompliance, describeKfCutChips, describeRecommendationChanges, formatShareDelta
} from '../../frontend/src/utils/confederationBudgetRequestUi.js';

// Issue #351: citljiv prikaz preporuke KF (REQ-SW-878, REQ-SW-880).
test('smanjenja KF i promjene raspodjele kao kratke oznake', () => {
  assert.deepEqual(describeKfCutChips({ cuts: [{ pot: 'infrastructure', percent: 75 }, { pot: 'education', percent: 40 }] }).map((chip) => chip.label),
    ['Infrastruktura −75%', 'Obrazovanje −40%']);
  assert.deepEqual(describeKfCutChips(null), []);
  const rows = [
    { key: 'military', name: 'vojska', current: 35, recommended: 30, delta: -5 },
    { key: 'infrastructure', name: 'infrastruktura', current: 15, recommended: 20, delta: 5 },
    { key: 'foreign', name: 'spoljne obaveze', current: 15, recommended: 15, delta: 0 }
  ];
  assert.equal(describeRecommendationChanges(rows), 'vojska 35→30%, infrastruktura 15→20%');
  assert.equal(describeRecommendationChanges([]), 'bez promjene raspodjele');
  assert.deepEqual([5, -3, 0].map(formatShareDelta), ['+5', '−3', '—']);
});

test('pravila panela: bez prihvatanja, odbijanja i posljedica na odnos', () => {
  assert.match(BUDGET_REQUEST_RULES_NOTE, /ne prihvata niti odbija/);
  assert.doesNotMatch(BUDGET_REQUEST_RULES_NOTE, /odnos \+|oglusivanje/);
  const compliance = describeCompliance({ status: 'confirmed', compliance: { result: 'fulfilled', baseline: 35, current: 40, target: 41 } });
  assert.equal(compliance.label, 'Slijedi');
  assert.equal(compliance.hint, '35% → 40% (preporuka 41%)');
});

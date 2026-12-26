import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveSettlement } from '../../../frontend/src/utils/stateEconomyViewUi.js';
import { buildEconomyKpis } from '../../../frontend/src/utils/stateMoneyFlowUi.js';
import { buildSettlementEntries, resolveDeskSettlement } from '../../../frontend/src/utils/stateSettlementDeskUi.js';

const baseRecord = {
  state: { budget: 1804255 },
  incomeForecast: { total: 3000000, items: [{ key: 'city_tax', label: 'Porez', amount: 3000000 }] },
  obligations: { total: 584191, items: [{ key: 'army_upkeep', label: 'Održavanje vojske', amount: 584191 }] },
  ministerForecast: {
    total: 1611082,
    items: [
      { key: 'industry', label: 'Ministarstvo industrije', amount: 729553 },
      { key: 'education', label: 'Ministarstvo obrazovanja', amount: 478400 },
      { key: 'infrastructure', label: 'Ministarstvo infrastrukture', amount: 403129 }
    ]
  }
};

test('resolveSettlement i resolveDeskSettlement uključuju planirana ulaganja ministara (#878)', () => {
  const settlement = resolveSettlement(baseRecord);
  const { balance, ...desk } = resolveDeskSettlement(baseRecord);
  assert.deepEqual(desk, settlement);
  assert.equal(settlement.outflow, 584191 + 1611082);
  assert.equal(settlement.after, 1804255 + 3000000 - (584191 + 1611082));
  assert.equal(balance, 3000000 - (584191 + 1611082));
});

test('buildSettlementEntries dodaje red „Očekivana ulaganja ministara“ sa raspodjelom (#878)', () => {
  const entries = buildSettlementEntries(baseRecord);
  const row = entries.expense.find((entry) => entry.key === 'minister_investments');
  assert.ok(row);
  assert.equal(row.label, 'Očekivana ulaganja ministara');
  assert.equal(row.amount, 1611082);
  assert.equal(row.isEstimate, true);
  assert.match(row.detail, /Ministarstvo industrije/);
  assert.match(row.detail, /Ministarstvo obrazovanja/);
  assert.match(row.detail, /Ministarstvo infrastrukture/);
});

test('buildEconomyKpis i odsustvo mandata ostaju dosljedni (#878)', () => {
  const kpis = buildEconomyKpis(baseRecord);
  assert.match(kpis.find((item) => item.key === 'outflow').hint, /ulaganja ministara/);

  const withoutMinisters = { ...baseRecord, ministerForecast: null };
  assert.equal(resolveSettlement(withoutMinisters).outflow, 584191);
  assert.equal(buildSettlementEntries(withoutMinisters).expense.some((entry) => entry.key === 'minister_investments'), false);
});

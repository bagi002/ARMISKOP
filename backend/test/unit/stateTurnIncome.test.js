import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveStateTurnIncomes } from '../../src/services/territoryIncomePolicy.js';

const states = [
  { id: 1, isConfederation: false, territories: 1000 },
  { id: 2, isConfederation: false, territories: 500 },
  { id: 3, isConfederation: true, territories: 1500 },
  { id: 4, isConfederation: false, territories: 200 }
];

const cityIncomes = [
  { stateId: 1, taxIncome: 3000, factoryIncome: 2250 },
  { stateId: 1, taxIncome: 500, factoryIncome: 0 },
  { stateId: 2, taxIncome: 1500, factoryIncome: 0 },
  { stateId: 3, taxIncome: 999, factoryIncome: 999 }
];

const memberships = [
  { confederationStateId: 3, memberStateId: 1, contributionPercent: 10 },
  { confederationStateId: 3, memberStateId: 2, contributionPercent: 20 }
];

test('bruto prihod poteza je teritorija + porez gradova + profit fabrika', () => {
  const { incomes } = resolveStateTurnIncomes({ states, cityIncomes, memberships });
  assert.equal(incomes.get(1).territoryIncome, 2000);
  assert.equal(incomes.get(1).grossIncome, 2000 + 3500 + 2250);
  assert.equal(incomes.get(2).grossIncome, 1000 + 1500);
  assert.equal(incomes.get(4).grossIncome, 400);
});

test('doprinos clanice konfederaciji je procenat njenog stvarnog bruto prihoda', () => {
  const { incomes, contributions } = resolveStateTurnIncomes({ states, cityIncomes, memberships });
  assert.deepEqual(contributions, [
    { memberStateId: 1, confederationStateId: 3, amount: 775 },
    { memberStateId: 2, confederationStateId: 3, amount: 500 }
  ]);
  const confederation = incomes.get(3);
  assert.equal(confederation.territoryIncome, 0);
  assert.equal(confederation.taxIncome, 0);
  assert.equal(confederation.confederationIncome, 1275);
  assert.equal(confederation.grossIncome, 1275);
});

test('clanica bez prihoda i nulti procenat ne stvaraju doprinos', () => {
  const { contributions } = resolveStateTurnIncomes({
    states,
    cityIncomes: [],
    memberships: [
      { confederationStateId: 3, memberStateId: 4, contributionPercent: 0 },
      { confederationStateId: 3, memberStateId: 99, contributionPercent: 50 }
    ]
  });
  assert.deepEqual(contributions, []);
});

// REQ-SW-1508 (Issue #1138)
test('BDP konfederacije je zbir cijelih BDP-ova clanica, bez obzira na doprinos', () => {
  const zero = [...memberships, { confederationStateId: 3, memberStateId: 4, contributionPercent: 0 }];
  const { incomes } = resolveStateTurnIncomes({ states, cityIncomes, memberships: zero });
  assert.equal(incomes.get(1).gdp, incomes.get(1).grossIncome);
  assert.equal(incomes.get(3).gdp, 7750 + 2500 + 400, 'i clanica koja ne uplacuje ulazi cijela');
  assert.equal(incomes.get(3).grossIncome, 1275, 'prihod konfederacije ostaju samo doprinosi');
});

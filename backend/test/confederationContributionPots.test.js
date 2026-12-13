import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGET_KEYS, STATE_EXPENSE, availableForExpense, planExpenseDraw, sumMandatoryByBudget
} from '../../shared/economy/index.js';

// REQ-SW-739: doprinos konfederaciji se skida sa svih kasa, ne samo sa Spoljnih obaveza.

const CONTRIBUTION = STATE_EXPENSE.CONFEDERATION_CONTRIBUTION;
const sum = (parts) => Math.round(Object.values(parts).reduce((total, value) => total + value, 0) * 100) / 100;

test('doprinos se deli srazmerno kasama u plusu, a zbir je tacan iznos', () => {
  const balances = { military: 3500, education: 1500, industry: 2000, infrastructure: 1500, foreign: 1500 };
  const draws = planExpenseDraw(balances, CONTRIBUTION, 9500);
  assert.equal(sum(draws), 9500);
  assert.deepEqual(draws, { military: 3325, education: 1425, industry: 1900, infrastructure: 1425, foreign: 1425 });
  assert.ok(draws.foreign <= balances.foreign, 'spoljna kasa ne placa cio doprinos');
});

test('zaokruzivanje na cente ne stvara ni gubi novac', () => {
  const balances = { military: 333.33, education: 111.11, industry: 777.77, infrastructure: 1, foreign: 2.5 };
  const draws = planExpenseDraw(balances, CONTRIBUTION, 1000.01);
  assert.equal(sum(draws), 1000.01);
  BUDGET_KEYS.forEach((key) => assert.ok((draws[key] ?? 0) >= 0));
});

test('prazne i negativne kase ne placaju doprinos, a ukupan iznos ostaje', () => {
  const draws = planExpenseDraw({ military: 0, education: -500, industry: 1000, infrastructure: 0, foreign: -2000 }, CONTRIBUTION, 300);
  assert.deepEqual(draws, { industry: 300 });
});

test('bez kasa u plusu doprinos ostaje na Spoljnim obavezama (staro ponasanje)', () => {
  const zero = { military: 0, education: 0, industry: 0, infrastructure: 0, foreign: -10 };
  assert.deepEqual(planExpenseDraw(zero, CONTRIBUTION, 250), { foreign: 250 });
  assert.deepEqual(planExpenseDraw(zero, CONTRIBUTION, -5), { foreign: 0 });
});

test('ostali rashodi i dalje idu u svoju kasu', () => {
  assert.deepEqual(planExpenseDraw({ foreign: 10 }, STATE_EXPENSE.UN_TAX, 40), { foreign: 40 });
});

test('prognoza obaveza i raspolozivo koriste isto pravilo kao naplata', () => {
  const balances = { military: 600, education: 0, industry: 400, infrastructure: 0, foreign: -50 };
  const mandatory = sumMandatoryByBudget([{ key: CONTRIBUTION, amount: 500 }, { key: STATE_EXPENSE.UN_TAX, amount: 20 }], balances);
  assert.deepEqual(mandatory, { military: 300, education: 0, industry: 200, infrastructure: 0, foreign: 20 });
  assert.equal(availableForExpense(balances, CONTRIBUTION), 1000);
});

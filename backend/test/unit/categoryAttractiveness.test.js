import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCategoryAttractiveness } from '../../src/companies/portfolioPolicy.js';

// REQ-SW-236: stvarna nestasica ponude i kategorija bez proizvodjaca podizu privlacnost ulaska.
const emptiedAircraft = { sizeShare: 0.059, growth: 0.5, averageAdjustment: -0.13, hhi: 1, signal: 0, closedShare: 0 };

test('bez podataka o ponudi privlacnost ostaje kao ranije', () => {
  assert.equal(resolveCategoryAttractiveness(emptiedAircraft), 0.2531);
});

test('ozbiljna nestasica ponude racuna se iako rasprodajni popusti obaraju cene', () => {
  const value = resolveCategoryAttractiveness({ ...emptiedAircraft, supply: { shortage: true, severe: true } });
  assert.equal(value, 0.4531);
});

test('blaga nestasica daje deo bodova za nestasicu', () => {
  const value = resolveCategoryAttractiveness({ ...emptiedAircraft, supply: { shortage: true, severe: false } });
  assert.equal(value, 0.3731);
});

test('kategorija u kojoj niko ne moze da proizvodi je potpuno otvorena za konkurenciju', () => {
  assert.equal(resolveCategoryAttractiveness({ ...emptiedAircraft, producers: 0 }), 0.4031);
  assert.equal(resolveCategoryAttractiveness({ ...emptiedAircraft, producers: 1 }), 0.2531);
});

test('nestasica i odsustvo proizvodjaca zajedno vracaju ispraznjenu kategoriju u igru', () => {
  const value = resolveCategoryAttractiveness({ ...emptiedAircraft, producers: 0, supply: { shortage: true, severe: true } });
  assert.equal(value, 0.6031);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { applyBudgetUptake, describeUptake, resolveUptakeWill } from '../../../shared/confederation/index.js';

// REQ-SW-1498 (Issue #1120): AI vlada republike prati preporuku KF koliko želi i koliko može, a smije i ništa.
const KEYS = ['military', 'education', 'industry', 'infrastructure', 'foreign'];
const own = { military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15 };
const recommendedShares = { military: 25, education: 15, industry: 25, infrastructure: 25, foreign: 10 };
const budget = { expectedIncome: 1000, cycleTurns: 4, mandatoryNext: {}, balances: {} };
const plan = (lines = {}) => ({
  shares: own, notes: [],
  lines: KEYS.map((key) => ({ key, share: own[key], mandatory: 0, desired: 0, fromBalance: 0, invests: true, reasons: [], priority: null, ...lines[key] }))
});
const request = (will, extra = {}) => ({ will, atWar: false, payload: { confederationName: 'KF', pots: ['infrastructure', 'industry'], recommendedShares }, ...extra });
const total = (shares) => Object.values(shares).reduce((sum, value) => sum + value, 0);

test('volja zavisi od stava i odnosa prema KF, od potpunog odbijanja do punog praćenja', () => {
  const loyal = { powerBias: 40, independenceDesire: 5 };
  const separatist = { powerBias: -45, independenceDesire: 95 };
  assert.equal(resolveUptakeWill({ stance: loyal, relation: 40 }), 100);
  assert.equal(resolveUptakeWill({ stance: separatist, relation: 0 }), 0);
  const middle = [-60, 0, 60].map((relation) => resolveUptakeWill({ stance: { powerBias: 0, independenceDesire: 40 }, relation }));
  assert.ok(middle[0] < middle[1] && middle[1] < middle[2], 'bolji odnos znači veću volju');
  assert.ok(middle[0] > 0 && middle[2] < 100);
});

test('vlada pomjera raspodjelu za onaj dio preporuke koji želi', () => {
  assert.deepEqual(applyBudgetUptake(plan(), request(100), budget).shares, recommendedShares);
  const half = applyBudgetUptake(plan(), request(50), budget);
  assert.deepEqual([half.shares.infrastructure, half.shares.industry, total(half.shares)], [20, 22, 100]);
  assert.match(half.lines.find((line) => line.key === 'infrastructure').reasons[0], /preporuka KF KF: \+5% priliva/);
  const refused = applyBudgetUptake(plan(), request(0), budget);
  assert.deepEqual(refused.shares, own);
  assert.match(refused.notes[0], /ne želi da se vodi preporukom/);
  assert.equal(applyBudgetUptake(plan(), null, budget).uptake, undefined, 'bez preporuke nema odluke');
});

test('obaveze, rat i pune kase ograničavaju praćenje i vlada kaže zašto', () => {
  const war = applyBudgetUptake(plan(), request(100, { atWar: true }), budget);
  assert.equal(war.shares.military, 35);
  assert.equal(war.uptake.moved, 5, 'ostaju samo spoljne obaveze');
  assert.match(describeUptake(war.uptake), /u ratu se Vojska ne smanjuje/);
  // Vojska ima 34% obaveza ciklusa, pa smije dati jedan poen.
  const bound = applyBudgetUptake(plan({ military: { mandatory: 1360 } }), request(100), budget);
  assert.equal(bound.shares.military, 34);
  assert.match(describeUptake(bound.uptake), /zbog obaveza se ne mogu smanjiti: Vojska/);
  const full = applyBudgetUptake(plan({ industry: { invests: false, desired: 400, fromBalance: 0 } }), request(100), budget);
  assert.equal(full.shares.industry, 20, 'ministar industrije nema gdje da uloži više');
  assert.match(describeUptake(full.uptake), /već imaju dovoljno novca: Fabrike/);
  assert.equal(total(full.shares), 100);
});

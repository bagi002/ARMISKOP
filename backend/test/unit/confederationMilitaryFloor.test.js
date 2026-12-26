import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyMilitaryFloor, describeMilitaryFloor, resolveMilitaryFloorReference
} from '../../../shared/confederation/index.js';

// Issue #360 (REQ-SW-885): KF cuva vojni budzet kada prihod padne; brojke po simulaciji 257 (SFRJ 1985).
function plan(shares, mandatory = {}, priority = {}) {
  return {
    shares,
    lines: Object.keys(shares).map((key) => ({ key, share: shares[key], mandatory: mandatory[key] ?? 0, priority: priority[key] ?? null }))
  };
}

const sfrj = () => plan(
  { military: 13, education: 48, industry: 22, infrastructure: 16, foreign: 1 },
  { military: 658_524, education: 3_053_983 }
);

test('referenca je vojni priliv po potezu prethodnog primijenjenog ciklusa', () => {
  const reference = resolveMilitaryFloorReference({ applied: true, forecast: { expectedIncome: 5_000_000 }, decision: { shares: { military: 12 } } });
  assert.deepEqual(reference, { amount: 600_000, income: 5_000_000 });
  assert.equal(resolveMilitaryFloorReference({ applied: false, forecast: { expectedIncome: 5_000_000 }, decision: { shares: { military: 12 } } }), null);
  assert.equal(resolveMilitaryFloorReference(null), null);
});

test('pad priliva dize procenat vojske; prvo daju infrastruktura i industrija', () => {
  const { shares, floor } = applyMilitaryFloor(sfrj(), {
    reference: { amount: 600_000, income: 5_000_000 }, expectedIncome: 3_821_390, cycleTurns: 4
  });
  assert.equal(shares.military, 16);
  assert.equal(Object.values(shares).reduce((sum, value) => sum + value, 0), 100);
  assert.equal(shares.education, 48);
  assert.equal(shares.industry + shares.infrastructure, 35);
  assert.ok(shares.military / 100 * 3_821_390 >= 600_000);
  assert.match(describeMilitaryFloor(floor), /Vojska 13% -> 16%/);
});

test('bez pada priliva ili kada vojska vec ima dovoljno nema promjene', () => {
  const base = sfrj();
  assert.equal(applyMilitaryFloor(base, { reference: { amount: 600_000, income: 3_000_000 }, expectedIncome: 3_821_390, cycleTurns: 4 }).floor, null);
  assert.equal(applyMilitaryFloor(base, { reference: { amount: 400_000, income: 5_000_000 }, expectedIncome: 3_821_390, cycleTurns: 4 }).floor, null);
  assert.equal(applyMilitaryFloor(base, { reference: null, expectedIncome: 3_821_390, cycleTurns: 4 }).floor, null);
});

test('kase ne padaju ispod obaveza ni namjenske rezerve; poslije njih daje obrazovanje', () => {
  const tight = plan(
    { military: 10, education: 50, industry: 8, infrastructure: 6, foreign: 26 },
    { industry: 760_000, infrastructure: 560_000, education: 3_000_000 }
  );
  const { shares, floor } = applyMilitaryFloor(tight, { reference: { amount: 1_000_000, income: 6_000_000 }, expectedIncome: 4_000_000, cycleTurns: 4 });
  assert.equal(shares.military, 25);
  assert.equal(shares.industry, 5);
  assert.equal(shares.infrastructure, 4);
  assert.equal(shares.education, 40);
  assert.equal(shares.foreign, 26);
  assert.equal(floor.short, 0);
  const reserved = plan({ military: 10, education: 60, industry: 0, infrastructure: 0, foreign: 30 }, {}, { education: { amount: 1 } });
  const kept = applyMilitaryFloor(reserved, { reference: { amount: 1_000_000, income: 6_000_000 }, expectedIncome: 4_000_000, cycleTurns: 4 });
  assert.equal(kept.shares.education, 60);
  assert.equal(kept.shares.military, 25);
  assert.equal(kept.shares.foreign, 15);
});

test('vojska ne prelazi gornju granicu od 50%', () => {
  const { shares, floor } = applyMilitaryFloor(sfrj(), { reference: { amount: 3_000_000, income: 6_000_000 }, expectedIncome: 3_821_390, cycleTurns: 4 });
  assert.equal(shares.military, 50);
  assert.equal(floor.target, 50);
});

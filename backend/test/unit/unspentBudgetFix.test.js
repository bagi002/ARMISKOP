import test from 'node:test';
import assert from 'node:assert/strict';
import { BUDGET_KEYS } from '../../../shared/economy/index.js';
import {
  EDUCATION_DIRECTIVE_POLICY, planMinistry, planStateBudget, resolveMilitaryDesire
} from '../../../shared/government/index.js';

// REQ-SW-549: drzave ne smiju gomilati priliv u kasama koje ga ne trose.

const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));

test('bez ulagaca viska priliv preko zelja ide civilnim ministarstvima, ne Vojsci/Spoljnim', () => {
  const plan = planStateBudget({
    cycleTurns: 4,
    expectedIncome: 10000,
    profile: 'militaristic',
    shares: { ...zero, military: 40, foreign: 20, education: 15, industry: 15, infrastructure: 10 },
    mandatoryNext: zero,
    balances: { ...zero, industry: 500_000, education: 500_000, infrastructure: 500_000 },
    proposals: {
      military: { desired: 8_000, reasons: [], invests: false },
      education: { desired: 0, reasons: [], invests: false },
      industry: { desired: 0, reasons: [], invests: false },
      infrastructure: { desired: 0, reasons: [], invests: false },
      foreign: { desired: 0, reasons: [], invests: false }
    }
  });
  // Neto zelja vojske ~20% (8000/40000); ostatak ne smije napuhati Vojsku/Spoljne.
  assert.ok(plan.shares.military <= 25, `vojska ${plan.shares.military}% ne smije gutati višak`);
  assert.ok(plan.shares.foreign <= 5, `spoljni ${plan.shares.foreign}% ne smije gutati višak`);
  const civil = plan.shares.education + plan.shares.industry + plan.shares.infrastructure;
  assert.ok(civil >= 70, `civilna ministarstva ${civil}% trebaju primiti višak`);
  assert.ok(plan.notes.some((note) => note.includes('civilnim ministarstvima')));
});

test('ratna Vojska sa velikim viskom ne prima invests (ne gutati priliv)', () => {
  const hungry = resolveMilitaryDesire({ fill: 100, growth: 100, atWar: true, cap: 1000, surplus: 0 });
  assert.equal(hungry.invests, true);
  const stuffed = resolveMilitaryDesire({ fill: 100, growth: 100, atWar: true, cap: 1000, surplus: 10_000 });
  assert.equal(stuffed.invests, false);
  assert.equal(stuffed.funded, true);
});

test('obrazovanje u fazi viska trosi djelimicni XP kad pun nivo ne stane', () => {
  const pot = 80_000;
  const directive = EDUCATION_DIRECTIVE_POLICY.normalize({
    enabled: true,
    style: 'keeper',
    budgetSharePercent: 100,
    investSurplus: true,
    reserve: 0,
    goals: [{ key: 'keep_level', enabled: true }, { key: 'more_graduates', enabled: false }]
  });
  // Nivo 10 trazi puno XP; 25% od 80k = 20k ne pokriva pun nivo, ali djelimicni XP da.
  const plan = planMinistry('education', {
    pot,
    upkeep: 0,
    cities: [{
      id: 1,
      name: 'Grad',
      population: 50_000,
      isOccupied: false,
      ownSharePercent: 100,
      universities: [{ id: 7, name: 'UN', xp: 5000, level: 10 }]
    }]
  }, directive);
  assert.ok(plan.spent > 1000, `očekivana potrošnja viška, spent=${plan.spent}`);
  assert.ok(plan.actions.some((action) => String(action.reason).includes('djelimični XP')));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { EDUCATION_DIRECTIVE_POLICY, planMinistry } from '../../../shared/government/index.js';

// REQ-SW-549: drzave ne smiju gomilati priliv u kasama koje ga ne trose.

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

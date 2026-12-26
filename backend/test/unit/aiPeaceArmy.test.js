import test from 'node:test';
import assert from 'node:assert/strict';
import { planRecruit, resolveForceRifles, resolveForceTarget } from '../../../shared/military/index.js';
import { resolveDesiredCap } from '../../../shared/government/budgetCyclePlanner.js';

function world(ownUnits, foreignUnits) {
  return {
    stateId: 1,
    ownStates: new Set([1]),
    cellCounts: new Map([[1, 800], [2, 800]]),
    stateArmyCount: 1,
    units: [
      ...Array.from({ length: ownUnits }, () => ({ stateId: 1, strength: 100 })),
      ...Array.from({ length: foreignUnits }, () => ({ stateId: 2, strength: 100 }))
    ]
  };
}

test('mirnodopska snaga prati prosjek drugih drzava, najvise 3 jedinice po potezu', () => {
  const target = resolveForceTarget(world(1, 6));
  assert.equal(target.missingUnits, 5);
  assert.equal(target.armyMissingUnits, 3);
  assert.equal(resolveForceRifles(world(1, 6)), 1800);
});

test('drzava bez vojske trazi bar osnovnu odbranu', () => {
  assert.equal(resolveForceTarget(world(0, 0)).missingUnits, 2);
  assert.equal(resolveForceRifles(null), 0);
});

test('kasa sa 0% udjela smije da trazi dio ukupnog priliva', () => {
  assert.equal(resolveDesiredCap(0, 0), 0);
  assert.equal(resolveDesiredCap(0, 0, 1000000), 250000);
  assert.equal(resolveDesiredCap(100000, 0, 100000), 300000);
});

test('regrutacija objasnjava cekanje na puske za mirnodopsku snagu', () => {
  const army = {
    groups: [], reserveCounts: {}, pendingByCategory: { small_arms: 500 }, spendable: 1000000, buyEnabled: true, forceRifles: 1800
  };
  const result = planRecruit(army, { budgetSharePercent: 50, newUnitMinRifles: 300 });
  assert.equal(result.actions.length, 0);
  assert.match(result.skipped[0], /čeka puške za 1800 vojnika/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveBattleRound } from '../src/combat/battleRoundResolver.js';
import { resolveFrontShift, resolveRelativeAdvantage } from '../src/combat/territoryPolicy.js';

let stackCounter = 0;

function stack(groupId, category, attack, defense, health, quantity, name) {
  stackCounter += 1;

  return {
    stackId: stackCounter,
    engagementId: groupId,
    participantId: groupId,
    stateId: groupId,
    stateName: `Drzava ${groupId}`,
    armyId: groupId,
    armyName: `Vojska ${groupId}`,
    groupId,
    groupName: `Jedinica ${groupId}`,
    name: name ?? `${category}-${quantity}`,
    category,
    attack,
    defense,
    health,
    quantity
  };
}

function lossSummary(losses) {
  return losses.casualties.map((casualty) => [casualty.weaponName, casualty.domain, casualty.lostQuantity]);
}

test('golden fixture 1: cisto kopneni sudar sa proporcionalnom raspodelom gubitaka', () => {
  const attackerStacks = [stack(1, 'tanks', 100, 50, 100, 6, 'Napadacki tenk')];
  const defenderStacks = [
    stack(2, 'tanks', 30, 20, 100, 4, 'Odbrambeni tenk'),
    stack(3, 'artillery', 40, 10, 50, 8, 'Odbrambena haubica')
  ];

  const result = resolveBattleRound({
    battle: { targetTerritory: 100, backlineTerritory: 100, frontPosition: 0 },
    attackerStacks,
    defenderStacks
  });

  assert.equal(result.attacker.combatPoints.groundPoints, 600 - 80 - 80);
  assert.equal(result.defender.combatPoints.groundPoints, 120 + 320 - 300);
  assert.equal(result.attacker.combatPoints.airPoints, 0);

  assert.deepEqual(lossSummary(result.defender.losses), [
    ['Odbrambena haubica', 'ground', 4],
    ['Odbrambeni tenk', 'ground', 2]
  ]);
  assert.equal(result.defender.losses.groundPointsSpent, 400);
  assert.equal(result.defender.losses.groundPointsExpired, 40);

  assert.deepEqual(lossSummary(result.attacker.losses), [['Napadacki tenk', 'ground', 1]]);
  assert.equal(result.attacker.losses.groundPointsExpired, 40);

  assert.equal(result.relativeAdvantage, resolveRelativeAdvantage(440, 140));
  assert.equal(result.frontShift, 25);
  assert.equal(result.frontPositionAfter, 25);
  assert.equal(result.completionReason, null);
});

test('golden fixture 2: vazdusni prioriteti i uslovni ATK PVO', () => {
  const attackerStacks = [
    stack(10, 'aircraft', 200, 60, 200, 2, 'Lovac'),
    stack(10, 'pvo', 90, 80, 60, 2, 'Raketni sistem'),
    stack(11, 'tanks', 60, 40, 100, 3, 'Tenk podrske')
  ];
  const defenderStacks = [
    stack(20, 'helicopters', 80, 30, 100, 2, 'Helikopter'),
    stack(20, 'pvo', 50, 40, 70, 1, 'PVO baterija'),
    stack(21, 'tanks', 50, 45, 120, 2, 'Odbrambeni tenk')
  ];

  const result = resolveBattleRound({
    battle: { targetTerritory: 40, backlineTerritory: 40, frontPosition: 5 },
    attackerStacks,
    defenderStacks
  });

  assert.equal(result.attacker.combatPoints.pvoAttackCounted, true);
  assert.equal(result.attacker.combatPoints.airPoints, 400 + 180 - 40 - 0);
  assert.equal(result.defender.combatPoints.pvoAttackCounted, true);
  assert.equal(result.defender.combatPoints.airPoints, 0, 'ATK PVO odbrane ne nadoknadjuje DEF napadaca');

  const defenderDestruction = result.defender.losses.destructionLog.map((entry) => [entry.category, entry.order]);
  assert.deepEqual(defenderDestruction, [
    ['helicopters', 1],
    ['helicopters', 2],
    ['pvo', 3],
    ['tanks', 4],
    ['tanks', 5]
  ]);

  assert.equal(result.defender.losses.airPointsSpent, 100 + 100 + 70 + 120 + 120);
  assert.equal(result.defender.losses.airPointsExpired, 30);
  assert.equal(result.defender.wiped, true);
  assert.deepEqual(lossSummary(result.attacker.losses), [['Tenk podrske', 'ground', 1]]);
  assert.equal(result.attacker.losses.groundPointsExpired, 40);
  assert.equal(result.completionReason, 'defender_forces_destroyed');
});

test('golden fixture 3: nadmoc ispod pet procenata ostavlja front na mestu', () => {
  const attackerStacks = [stack(30, 'tanks', 100, 100, 200, 5, 'Tenk A')];
  const defenderStacks = [stack(40, 'tanks', 98, 100, 200, 5, 'Tenk B')];

  const result = resolveBattleRound({
    battle: { targetTerritory: 200, backlineTerritory: 200, frontPosition: -10 },
    attackerStacks,
    defenderStacks
  });

  assert.equal(result.attacker.combatPoints.groundPoints, 0);
  assert.equal(result.defender.combatPoints.groundPoints, 0);
  assert.equal(result.frontShift, 0);
  assert.equal(result.frontPositionAfter, -10);
  assert.equal(result.attacker.losses.casualties.length, 0);
  assert.equal(result.defender.losses.casualties.length, 0);
  assert.equal(result.completionReason, null);
});

test('front se ogranicava na ciljanu teritoriju i zaledje', () => {
  const attackerStacks = [stack(50, 'tanks', 500, 50, 100, 10, 'Tenk')];
  const defenderStacks = [stack(60, 'tanks', 10, 10, 5000, 1, 'Bunker')];

  const result = resolveBattleRound({
    battle: { targetTerritory: 20, backlineTerritory: 20, frontPosition: 18 },
    attackerStacks,
    defenderStacks
  });

  assert.equal(result.frontPositionAfter, 20);
  assert.equal(result.completionReason, 'target_territory_taken');
});

test('samo vazdusne snage ne mogu zauzimati teritoriju', () => {
  const attackerStacks = [stack(70, 'aircraft', 300, 80, 200, 4, 'Bombarder')];
  const defenderStacks = [stack(80, 'tanks', 10, 10, 100, 2, 'Tenk')];

  const shift = resolveFrontShift({
    attackerGroundPoints: 0,
    defenderGroundPoints: 0,
    targetTerritory: 100,
    attackerCanOccupy: false,
    defenderCanOccupy: true
  });

  assert.equal(shift.shift, 0);

  const result = resolveBattleRound({
    battle: { targetTerritory: 100, backlineTerritory: 100, frontPosition: 0 },
    attackerStacks,
    defenderStacks
  });

  assert.equal(result.attacker.combatPoints.groundPoints, 0);
  assert.equal(result.frontShift, 0);
});

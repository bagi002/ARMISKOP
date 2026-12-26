import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveBattleRound } from '../../src/combat/battleRoundResolver.js';
import { MAX_ROUND_HEALTH_LOSS_RATIO } from '../../src/combat/combatBalancePolicy.js';
import { resolveFrontShift } from '../../src/combat/territoryPolicy.js';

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

test('golden fixture 1: kopneni sudar sa utvrdjenom odbranom, granicom gubitaka i prenosom', () => {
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

  assert.equal(result.attacker.combatPoints.groundPoints, 269.46107784);
  assert.equal(result.defender.combatPoints.groundPoints, 118.04878049);
  assert.equal(result.attacker.combatPoints.airPoints, 0);

  assert.equal(result.defender.losses.healthLossCap, 800 * MAX_ROUND_HEALTH_LOSS_RATIO);
  assert.deepEqual(lossSummary(result.defender.losses), [
    ['Odbrambena haubica', 'ground', 3],
    ['Odbrambeni tenk', 'ground', 1]
  ]);
  assert.equal(result.defender.losses.groundPointsSpent, 250);
  assert.equal(result.defender.losses.groundPointsExpired, 19.46107784);

  assert.deepEqual(lossSummary(result.attacker.losses), [['Napadacki tenk', 'ground', 1]]);
  assert.equal(result.attacker.losses.groundPointsExpired, 18.04878049);

  assert.deepEqual(result.balance.carryOut, {
    attacker: { air: 0, ground: 19.46107784 },
    defender: { air: 0, ground: 18.04878049 }
  });
  assert.equal(result.relativeAdvantage, 0.56190786);
  assert.equal(result.frontShift, 25, 'pun tempo ogranicen na cetvrtinu cilja');
  assert.equal(result.frontPositionAfter, 25);
  assert.equal(result.completionReason, null);
});

test('golden fixture 2: vazdusni prioriteti, uslovni ATK PVO i granica gubitaka po krugu', () => {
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
  assert.equal(result.attacker.combatPoints.aircraftAirShare, 0.39215686, 'HELTH helikoptera 200 od 510 ciljeva');
  assert.equal(result.attacker.combatPoints.airPoints, 153.9995192);
  assert.equal(result.attacker.combatPoints.groundPoints, 138.03098831);
  assert.equal(result.defender.combatPoints.pvoAttackCounted, true);
  assert.equal(result.defender.combatPoints.airPoints, 2.13675214);

  assert.equal(result.defender.losses.healthLossCap, 510 * MAX_ROUND_HEALTH_LOSS_RATIO);
  assert.deepEqual(
    result.defender.losses.destructionLog.map((entry) => [entry.category, entry.order]),
    [['helicopters', 1], ['pvo', 2]],
    'zajednicki limit ostavlja prostor oba domena'
  );
  assert.equal(result.defender.losses.airPointsSpent, 100);
  assert.equal(result.defender.losses.airPointsExpired, 53.9995192);
  assert.equal(result.defender.wiped, false);
  assert.deepEqual(lossSummary(result.attacker.losses), []);
  assert.equal(result.attacker.losses.groundPointsExpired, 48.98550725);
  assert.equal(result.frontShift, 10, 'dubina operacije ogranicava prodor');
  assert.equal(result.frontPositionAfter, 15);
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
    attackerPushPoints: 300,
    defenderPushPoints: 0,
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

  assert.ok(result.attacker.combatPoints.groundPoints > 0, 'avioni napadaju kopno ali ga ne drze');
  assert.ok(result.frontShift <= 0, 'napad bez kopnenih snaga ne napreduje');
});

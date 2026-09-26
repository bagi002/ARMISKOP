import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveBattleRound } from '../src/combat/battleRoundResolver.js';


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

test('postojeci prenos po strani sabira fond kroz vise krugova bez ostecenja stacka', () => {
  let a = [stack(30, 'tanks', 100, 100, 200, 5, 'Tenk A')];
  let d = [stack(40, 'tanks', 98, 100, 200, 5, 'Tenk B')];
  let battle = { targetTerritory: 200, backlineTerritory: 200, frontPosition: 0 };
  const first = resolveBattleRound({ battle, attackerStacks: a, defenderStacks: d });
  assert.equal(first.attacker.losses.casualties.length, 0);
  assert.equal(first.defender.losses.casualties.length, 0);
  assert.equal(first.balance.carryOut.attacker.ground, first.attacker.combatPoints.groundPoints);
  assert.equal(first.balance.carryOut.defender.ground, first.defender.combatPoints.groundPoints);
  let totalLost = 0;
  for (let index = 0; index < 5; index++) {
    const r = resolveBattleRound({ battle, attackerStacks: a, defenderStacks: d });
    totalLost += r.attacker.losses.casualties.length + r.defender.losses.casualties.length;
    battle = { ...battle, frontPosition: r.frontPositionAfter, carriedDamage: r.balance.carryOut };
    a = r.attacker.survivingStacks; d = r.defender.survivingStacks;
    for (const item of [...a, ...d]) assert.equal(item.health, 200);
  }
  assert.ok(totalLost > 0);
});

test('prenos kopnenih poena prema helikopteru ide do njegove dvostruke cene', () => {
  const attackerStacks = [stack(90, 'tanks', 130, 10, 100, 1, 'Tenk')];
  const defenderStacks = [stack(91, 'helicopters', 5, 0, 100, 1, 'Helikopter')];

  const result = resolveBattleRound({
    battle: { targetTerritory: 100, backlineTerritory: 100, frontPosition: 0 },
    attackerStacks,
    defenderStacks
  });

  assert.equal(result.attacker.combatPoints.groundPoints, 130);
  assert.equal(result.defender.losses.casualties.length, 0, '130 poena ne placa 2 x 100 HELTH');
  assert.equal(result.balance.carryOut.attacker.ground, 130);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveBattleRound } from '../../src/combat/battleRoundResolver.js';
import { FORTUNE_SPREAD, resolveFortuneSeed, resolveRoundFortune } from '../../src/combat/combatFortunePolicy.js';

let stackCounter = 0;

function stack(groupId, category, attack, defense, health, quantity, name) {
  stackCounter += 1;
  return { stackId: stackCounter, engagementId: groupId, participantId: groupId, stateId: groupId,
    stateName: `Drzava ${groupId}`, armyId: groupId, armyName: `Vojska ${groupId}`, groupId,
    groupName: `Jedinica ${groupId}`, name, category, attack, defense, health, quantity };
}

function lostOf(losses, name) {
  return losses.casualties.filter((item) => item.weaponName === name).reduce((sum, item) => sum + item.lostQuantity, 0);
}

test('sreca je reproducibilna po bici i krugu, ogranicena na +-15%, a bez ID bitke neutralna', () => {
  const first = resolveRoundFortune({ id: 7, roundNumber: 3 });
  assert.deepEqual(resolveRoundFortune({ id: 7, roundsPlayed: 2 }), first);
  assert.equal(first.seed, 'battle-7-round-3');
  assert.notDeepEqual(resolveRoundFortune({ id: 7, roundNumber: 4 }), first);
  assert.equal(resolveFortuneSeed({}), null);
  assert.deepEqual(resolveRoundFortune({}).attacker, { air: 1, ground: 1 });

  const factors = [];
  for (let id = 1; id <= 300; id += 1) {
    const fortune = resolveRoundFortune({ id, roundNumber: 1 });
    factors.push(fortune.attacker.air, fortune.attacker.ground, fortune.defender.air, fortune.defender.ground);
  }
  assert.ok(factors.every((factor) => factor >= 1 - FORTUNE_SPREAD && factor <= 1 + FORTUNE_SPREAD));
  const mean = factors.reduce((sum, factor) => sum + factor, 0) / factors.length;
  assert.ok(Math.abs(mean - 1) < 0.02, `prosek srece ${mean}`);
  assert.ok(factors.filter((factor) => Math.abs(factor - 1) > 0.1).length < factors.length * 0.2);
});

test('sreca menja fond kruga, ali nominalni fond ostaje zabelezen', () => {
  const attackerStacks = [stack(1, 'tanks', 100, 50, 100, 6, 'Napadacki tenk')];
  const defenderStacks = [stack(2, 'tanks', 30, 20, 100, 4, 'Odbrambeni tenk')];
  const battle = { id: 11, roundNumber: 1, targetTerritory: 1000, backlineTerritory: 1000, frontPosition: 0 };
  const result = resolveBattleRound({ battle, attackerStacks, defenderStacks });
  const fortune = resolveRoundFortune(battle);
  assert.deepEqual(result.balance.fortune, fortune);
  const points = result.attacker.combatPoints;
  assert.ok(Math.abs(points.groundPoints - points.nominalGroundPoints * fortune.attacker.ground) < 1e-6);
});

test('elitno naoruzanje gubi srazmerno, a jeftino nije stit koji upija sve gubitke', () => {
  const attackerStacks = [stack(1, 'tanks', 400, 200, 400, 30, 'Napadac')];
  const defenderStacks = [
    stack(2, 'tanks', 200, 150, 300, 10, 'Elitni tenk'),
    stack(3, 'tanks', 20, 10, 50, 40, 'Jeftini tenk')
  ];
  const result = resolveBattleRound({
    battle: { targetTerritory: 1000, backlineTerritory: 1000, frontPosition: 0 },
    attackerStacks,
    defenderStacks
  });
  const eliteLost = lostOf(result.defender.losses, 'Elitni tenk');
  const cheapLost = lostOf(result.defender.losses, 'Jeftini tenk');
  assert.ok(eliteLost > 0, 'elitni tenkovi takodje trpe gubitke');
  assert.ok(cheapLost > 0 && cheapLost < 40, 'jeftini tenkovi nisu potpuno potroseni pre elitnih');
  assert.ok(cheapLost / 40 > eliteLost / 10, 'slabije naoruzanje i dalje gubi veci udeo');
});

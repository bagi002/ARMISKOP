import test from 'node:test';
import assert from 'node:assert/strict';
import { authorizeMultiplayerRequest, matchRule } from '../../src/services/multiplayer/authorizationRules.js';
import { buildDefaultBattleRounds } from '../../src/services/multiplayer/defaultBattleApprovals.js';

test('pravila pristupa prepoznaju rute i parametre', () => {
  assert.equal(matchRule('GET', '/armies/7').params.armyId, '7');
  assert.equal(matchRule('POST', '/armies/7/groups/3/transfer-to-army').rule.path, '/armies/:armyId/*');
  // Elitnost jedinice je PUT i mora imati pravilo (vlasnik vojske), inace je igracu zabranjena.
  assert.equal(matchRule('PUT', '/armies/7/groups/3/elite').rule.path, '/armies/:armyId/*');
  assert.equal(matchRule('PUT', '/armies/7/groups/3/elite').params.armyId, '7');
  assert.equal(matchRule('POST', '/cities/4/factories/2/invest').params.cityId, '4');
  assert.equal(matchRule('DELETE', '/').rule.path, '/');
  assert.equal(matchRule('POST', '/states').rule.path, '/states');
  assert.equal(matchRule('GET', '/statistics'), null);
  assert.equal(matchRule('POST', '/nepoznato'), null);
});

test('AI kompanije i politika marketa se ne mogu menjati u multiplayeru', async () => {
  const requests = [
    ['PATCH', '/companies/3'],
    ['PUT', '/companies/3/goals'],
    ['POST', '/companies/3/cash'],
    ['POST', '/companies/3/stock'],
    ['PUT', '/companies/3/parameters/advance'],
    ['POST', '/companies/3/products'],
    ['PUT', '/market/policy']
  ];
  for (const [method, path] of requests) {
    const denial = await authorizeMultiplayerRequest({ method, path, simulationId: 1, playerId: 1, body: {} });
    assert.match(denial, /AI kompanijama/);
  }
  assert.equal(await authorizeMultiplayerRequest({ method: 'GET', path: '/companies/3', simulationId: 1, playerId: 1 }), null);
});

test('podrazumevano odobrenje bitke uzima predlog bez izmena', () => {
  const [round] = buildDefaultBattleRounds([{
    battleId: 5,
    snapshotToken: 'tok',
    proposedFrontPositionAfter: 12,
    attacker: { lossLines: [{ stackId: 1, proposedLostQuantity: 3 }] },
    defender: { lossLines: [{ stackId: 2, proposedLostQuantity: 0 }] }
  }]);
  assert.deepEqual(round, {
    battleId: 5,
    snapshotToken: 'tok',
    frontPositionAfter: 12,
    attackerLosses: [{ stackId: 1, lostQuantity: 3 }],
    defenderLosses: [{ stackId: 2, lostQuantity: 0 }]
  });
});

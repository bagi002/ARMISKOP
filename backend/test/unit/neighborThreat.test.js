import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessThreats, expectedLoss, planDefenseOffer, planForeignOffer, resolveAid, resolveRivalGoal, resolveSharedThreat, resolveThreatTrigger, rivalryOf
} from '../../../shared/government/index.js';

// REQ-SW-1522, 1524, 1525, 1528, 1530: opasnost od susjeda, cilj vojske, pomoc i savezi.
const warParams = { minTension: 40, chancePercent: 25 };
const neighbor = (extra = {}) => ({
  id: 2, name: 'Susjed', relation: -60, strength: 1000, budget: 400_000, baseTension: 35, stake: 0.5, pact: false, enemy: false, warParams, ...extra
});
const env = (neighbors, extra = {}) => ({
  neighbors, own: 500, allied: 0, rivals: neighbors.map((entry) => ({ ...entry, rivalry: rivalryOf(entry.relation) })), ...extra
});
const defense = (world, extra = {}) => planDefenseOffer({ env: world, income: 50_000, cycleTurns: 4, budget: 300_000, ...extra });
const worth = (world, extra) => defense(world, extra).offer.value.at(-1);

test('rizik raste kad je susjed neprijateljski i kad je jaci od nas', () => {
  const risk = (entry, own = 500) => assessThreats([entry], own).risk;
  assert.ok(risk(neighbor()) > risk(neighbor({ baseTension: -20 })) * 5);
  assert.ok(risk(neighbor(), 300) > risk(neighbor(), 2000));
  assert.equal(risk(neighbor({ strength: 0 })), 0, 'susjed bez vojske ne moze da nas porazi');
  assert.ok(risk(neighbor({ enemy: true })) > risk(neighbor()));
});

test('vise neprijatelja zajedno je opasnije nego svaki posebno', () => {
  const pair = [neighbor(), neighbor({ id: 3, name: 'Drugi' })];
  const [first] = assessThreats(pair, 1500).rows;
  assert.ok(first.defeat > assessThreats([pair[0]], 1500).rows[0].defeat);
  const friend = assessThreats([pair[0], neighbor({ id: 3, relation: 60 })], 1500).rows[0];
  assert.ok(friend.defeat < first.defeat, 'prijateljski susjed se ne bi pridruzio napadu');
  assert.ok(expectedLoss(pair, 1500, 1000) > expectedLoss([pair[0]], 1500, 1000));
});

test('odbrana trazi vise uz lose odnose, a saveznici smanjuju potrebu', () => {
  const hostile = env([neighbor()]);
  const calm = env([neighbor({ relation: 50, baseTension: -25 })]);
  assert.ok(worth(hostile) > worth(calm) * 5);
  assert.ok(worth({ ...hostile, allied: 3000 }) < worth(hostile));
  assert.deepEqual(defense(hostile, { allowed: false }).offer.steps, [], 'konfederacija ne dozvoljava vojsku');
});

test('jaka zemlja cilja da pretekne suparnika, slaba da ga stigne', () => {
  const goal = (income) => resolveRivalGoal({ rivals: [{ id: 2, name: 'Suparnik', strength: 1000, rivalry: 0.9 }], own: 500, allied: 0, income, pricePerPoint: 300 });
  assert.ok(goal(3_000_000).target > 1400);
  assert.ok(goal(50_000).target < 1100);
  assert.equal(resolveRivalGoal({ rivals: [], own: 1, allied: 0, income: 1, pricePerPoint: 1 }), null);
});

test('kad je vojska dovoljno jaka, nova snaga vrijedi malo, pa se trka sama smiri', () => {
  const at = (own) => worth(env([neighbor()], { own }));
  assert.ok(at(6000) < at(900) / 5, `${at(6000)} prema ${at(900)}`);
});

test('pomoc ide susjedu sa kojim najvise smanjuje opasnost, ne neprijatelju u ratu', () => {
  const world = env([neighbor({ relation: -30 }), neighbor({ id: 3, name: 'Mali', relation: -60, strength: 50 }), neighbor({ id: 4, name: 'Protivnik', enemy: true })]);
  const offer = planForeignOffer({ env: world, income: 50_000, budget: 300_000 });
  assert.equal(offer.steps[0].targetId, 2);
  assert.ok(!offer.steps.some((step) => step.targetId === 4));
  const aid = resolveAid(offer, offer.spend[1]);
  assert.deepEqual(aid.map((entry) => entry.targetId), [2]);
  assert.deepEqual(resolveAid(offer, 0), []);
  assert.equal(planForeignOffer({ env: world, income: 50_000, budget: 300_000, aidAllowed: false }).steps.length, 0);
});

test('vanredni budzet razlikuje naoruzavanje susjeda od pogorsanja odnosa', () => {
  const view = (strength, relation) => ({ own: 1000, neighbors: [{ id: 2, strength, relation, enemy: false }] });
  assert.equal(resolveThreatTrigger(view(800, -60), view(820, -60)), null);
  assert.match(resolveThreatTrigger(view(800, -60), view(2500, -60)), /naglo naoružava/);
  assert.match(resolveThreatTrigger(view(2500, 30), view(2500, -60)), /odnosi sa susjedima/);
  assert.match(resolveThreatTrigger(view(2500, -60), view(800, -60)), /opasnost je naglo opala/);
  assert.equal(resolveThreatTrigger(null, view(800, -60)), null, 'stara partija bez zabiljezene opasnosti');
});

test('zajednicka opasnost postoji samo kad je sila neprijateljska prema obje drzave', () => {
  const power = (us, them, strength = 3000) => [{ strength, relationToUs: us, relationToThem: them }];
  assert.ok(resolveSharedThreat(power(-70, -70), 500, 500) > 0.6);
  assert.ok(resolveSharedThreat(power(-70, 50), 500, 500) < 0.05);
  assert.ok(resolveSharedThreat(power(-70, -70, 100), 500, 500) < 0.15, 'slaba sila nije razlog za savez');
  assert.equal(resolveSharedThreat([], 1, 1), 0);
});

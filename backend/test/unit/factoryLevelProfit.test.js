import assert from 'node:assert/strict';
import test from 'node:test';

const { resolveCityIncome, resolveFactoryEngineeredProfit } = await import('../../../shared/economy/employmentPolicy.js');
const {
  FACTORY_PROFIT_PER_WORKER, FACTORY_XP_POINT_COST, resolveFactoryLevelThreshold, resolveFactoryPlannedProfit, resolveFactoryWorkerProfit,
  resolveFactoryXpDecay
} = await import('../../../shared/economy/factoryPolicy.js');

// REQ-SW-1512: radnik u fabrici viseg nivoa donosi vise.
test('zarada radnika raste sa svakim nivoom, a nivo 1 ostaje na 1.50 EUR', () => {
  assert.equal(resolveFactoryWorkerProfit(1), FACTORY_PROFIT_PER_WORKER);
  assert.deepEqual([1, 5, 7, 10, 23].map((level) => resolveFactoryWorkerProfit(level).toFixed(2)), ['1.50', '1.77', '1.89', '2.04', '2.50']);
  for (let level = 1; level < 60; level += 1) assert.ok(resolveFactoryWorkerProfit(level + 1) > resolveFactoryWorkerProfit(level));
});

test('svaki sljedeci nivo dodaje manje i zarada se najvise udvostruci', () => {
  const step = (level) => resolveFactoryWorkerProfit(level + 1) - resolveFactoryWorkerProfit(level);
  for (let level = 1; level < 60; level += 1) assert.ok(step(level + 1) < step(level));
  assert.ok(resolveFactoryWorkerProfit(100000) <= 2 * FACTORY_PROFIT_PER_WORKER);
});

test('isti broj radnika u jednoj vecoj fabrici donosi vise nego u vise manjih', () => {
  const small = resolveCityIncome(9000, Array.from({ length: 6 }, () => ({ level: 1 })));
  const large = resolveCityIncome(9000, [{ level: 5 }]);
  assert.equal(small.employed, 9000);
  assert.equal(large.employed, 9000);
  assert.equal(large.taxIncome, small.taxIncome);
  assert.ok(large.factoryIncome > small.factoryIncome * 1.15);
});

test('racionalizacija i produktivnost se mnoze sa zaradom nivoa', () => {
  const factory = { level: 5, engineerEffects: { rationalization: 0.25, productivity: 0.2 } };
  assert.ok(Math.abs(resolveFactoryEngineeredProfit(factory, 6750) - resolveFactoryPlannedProfit(5) * 1.2) < 1e-6);
});

test('u punom gradu dizanje nivoa se isplati samo dok pokriva odrzavanje, pa nivo ne raste bez kraja', () => {
  const people = 30000;
  const net = (level) => resolveCityIncome(people, [{ level }]).factoryIncome
    - resolveFactoryXpDecay(resolveFactoryLevelThreshold(level)) * FACTORY_XP_POINT_COST;
  const levels = Array.from({ length: 40 }, (_, index) => index + 1);
  const best = levels.reduce((top, level) => (net(level) > net(top) ? level : top), 1);
  assert.ok(best >= 9 && best <= 12, `najisplativiji nivo je ${best}`);
});

import assert from 'node:assert/strict';
import test from 'node:test';

const { resolveCityIncome, resolveFactoryJobs } = await import('../../../shared/economy/employmentPolicy.js');
const { resolveFactoryPlannedProfit } = await import('../../../shared/economy/factoryPolicy.js');

function profitShare(population, engineerEffects = {}) {
  const factory = { level: 1, engineerEffects };
  const income = resolveCityIncome(population, [factory]);
  return { jobs: resolveFactoryJobs(factory), workers: income.workersByFactory[0], share: income.profitByFactory[0] / resolveFactoryPlannedProfit(1) };
}

test('fabrika: profit je srazmeran popunjenosti radnih mesta (REQ-SW-114)', () => {
  assert.equal(profitShare(900).share, 0.6);
  assert.equal(profitShare(1500).share, 1);
  assert.equal(profitShare(0).share, 0);
  assert.equal(profitShare(5000).share, 1);
});

test('fabrika: racionalizacija smanjuje radna mesta, pa isti ljudi daju veci deo profita (REQ-SW-114)', () => {
  const rationalized = profitShare(900, { rationalization: 0.2 });
  assert.equal(rationalized.jobs, 1200);
  assert.equal(rationalized.workers, 900);
  assert.equal(rationalized.share, 0.75);
  assert.equal(profitShare(720, { rationalization: 0.2 }).share, 0.6);
  assert.equal(profitShare(1200, { rationalization: 0.2 }).share, 1);
});

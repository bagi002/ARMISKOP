import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld, run } from '../helpers/unificationTestHarness.js';
import {
  industryNeedsMoney, planIdleInvestTransfers, resolveInfrastructureIdleReceivers, summarizeLaborMarket
} from '../../../shared/government/index.js';

const { loadPotBalances } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { redistributeIdleInfrastructureCash } = await import('../../src/services/government/ministerIdleTransfer.js');

// Issue #19 / REQ-SW-749: neiskoriscen saldo Infrastrukture iznad rezerve ide Industriji ili Obrazovanju.
const slack = summarizeLaborMarket([{ employed: 8000, unemployed: 2000, jobCapacity: 8000 }]);
const tight = summarizeLaborMarket([{ employed: 9990, unemployed: 10, jobCapacity: 10500 }]);
const hungryIndustry = { laborTight: false, available: 300000, remaining: 0, skipped: [] };
const fullIndustry = { laborTight: false, available: 300000, remaining: 250000, skipped: [] };

test('primaoci: industrija samo pri visokoj nezaposlenosti i kada joj fali novca', () => {
  assert.equal(industryNeedsMoney(hungryIndustry), true);
  assert.equal(industryNeedsMoney({ ...fullIndustry, skipped: [{ text: '3 gradova ceka novu fabriku: nema dovoljno novca u ovom potezu.' }] }), true);
  assert.equal(industryNeedsMoney(fullIndustry), false);
  assert.equal(industryNeedsMoney({ ...hungryIndustry, laborTight: true }), false);
  assert.deepEqual(resolveInfrastructureIdleReceivers({ labor: slack, industryPlan: hungryIndustry }), { industry: 2, education: 1 });
  assert.deepEqual(resolveInfrastructureIdleReceivers({ labor: slack, industryPlan: fullIndustry }), { education: 1 });
  assert.deepEqual(resolveInfrastructureIdleReceivers({ labor: tight, industryPlan: hungryIndustry }), { education: 2 });
  assert.deepEqual(resolveInfrastructureIdleReceivers({
    labor: slack, industryPlan: hungryIndustry, blockedReceivers: ['industry']
  }), { education: 1 }, 'novac se ne vraca kasi iz koje je stigao');
  assert.deepEqual(resolveInfrastructureIdleReceivers({ labor: tight, industryPlan: null, educationActive: false }), {});
});

test('rezerva: obaveze + cuvanje za 2 poteza + ovopotezna potrosnja; sitni ostatak ostaje', () => {
  const plan = (balance, extra) => planIdleInvestTransfers({
    balances: { infrastructure: balance },
    keepSpentByKey: { infrastructure: 50000 },
    idleKeys: ['infrastructure'],
    receiverWeights: { education: 1 },
    extraReserveByKey: { infrastructure: extra },
    minAmountByKey: { infrastructure: balance * 0.1 }
  });
  const moved = plan(1000000, 200000).actions.reduce((sum, action) => sum + action.amount, 0);
  assert.equal(moved, 1000000 - 100000 - 200000);
  assert.equal(plan(330000, 200000).actions.length, 0, '30.000 je ispod 10% stanja kase');
});

test('potez: zaglavljen saldo Infrastrukture ide Industriji i Obrazovanju, rezerva ostaje', async () => {
  const { id } = await createWorld();
  const before = await loadPotBalances(id.A);
  await run("UPDATE simulation_state_budget_pots SET balance = 2000000 WHERE state_id = ? AND category = 'infrastructure';", [id.A]);
  const plan = { spent: 100000, actions: [{ goal: 'keep_level', cost: 40000 }] };
  const report = {};
  const transfers = new Set();
  await redistributeIdleInfrastructureCash(id.A, plan, report, { labor: slack, industryPlan: hungryIndustry, transfers });
  const after = await loadPotBalances(id.A);
  const reserve = 40000 * 2 + 100000;
  assert.ok(Math.abs(after.infrastructure - reserve) < 1, `ostaje rezerva ${reserve}, a ostalo je ${after.infrastructure}`);
  const toIndustry = after.industry - before.industry;
  const toEducation = after.education - before.education;
  assert.ok(toIndustry > toEducation && toEducation > 0, `${toIndustry} / ${toEducation}`);
  assert.ok(transfers.has('infrastructure->industry'));
  assert.ok(report.notes.some((note) => note.includes('Infrastruktura')));

  // Ponovo u istom potezu: nema vise viska iznad rezerve, nista se ne prenosi.
  const again = {};
  await redistributeIdleInfrastructureCash(id.A, plan, again, { labor: slack, industryPlan: hungryIndustry, transfers });
  assert.equal(again.notes, undefined);
});

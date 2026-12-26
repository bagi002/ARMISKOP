import assert from 'node:assert/strict';
import test from 'node:test';
import { decideResolutionVote, summarizeResolution } from '../../../shared/government/index.js';

const world = { stateId: 1, ownStates: new Set([1]), allies: new Set([2]), enemies: new Set([3]) };
const params = { resolutionVoteRelation: 20, resolutionAgainstRelation: -20, acceptUnTaxPercent: 1 };
const taxRule = (amount) => ({ type: 'un_tax', targetScope: 'global', amount });
const vote = (resolution, proposerRelation = 0) => decideResolutionVote({ ...summarizeResolution({ proposerStateId: 9, ...resolution }, world), proposerRelation }, params).vote;

test('neutralna drzava glasa o maloj UN taksi umjesto da bude uzdrzana', () => {
  assert.equal(vote({ rules: [taxRule(0.5)] }), 'yes');
  assert.equal(vote({ rules: [taxRule(5)] }), 'no');
});

test('sadrzaj rezolucije: mjera protiv nas ili saveznika je protiv, protiv neprijatelja je za', () => {
  assert.equal(vote({ measures: [{ measureType: 'sanction', states: [{ stateId: 1 }] }] }, 80), 'no');
  assert.equal(vote({ rules: [{ type: 'budget_fine', targetScope: 'state', targetStateId: 2, amount: 5 }] }), 'no');
  assert.equal(vote({ measures: [{ measureType: 'sanction', states: [{ stateId: 3 }] }] }, -50), 'yes');
});

test('odnos sa predlagacem odlucuje kada rezolucija ne pogadja nas', () => {
  assert.equal(vote({}, 40), 'yes');
  assert.equal(vote({}, -40), 'no');
  assert.equal(vote({}), 'none');
  assert.equal(vote({ rules: [{ type: 'market_embargo', targetScope: 'global' }] }), 'no');
});

test('ogranicenje ili visoka taksa za sve clanice je protiv i kada je predlagac prijatelj (REQ-SW-519)', () => {
  assert.equal(vote({ rules: [taxRule(5)] }, 40), 'no');
  assert.equal(vote({ rules: [{ type: 'market_embargo', targetScope: 'global' }] }, 80), 'no');
});

// Ekonomska pomoc (REQ-SW-519): primalac 9 je predlagac; budzeti clanica i UN trezor.
const relationWorld = (relations) => ({ ...world, relationOf: (_from, to) => relations[to] ?? 0 });
const aid = (stateId, amount) => ({ measures: [{ measureType: 'economic_aid', amountPerState: amount, states: [{ stateId }] }] });
const budgets = new Map([[1, 300000], [2, 900000], [3, 1000000], [9, 5000000]]);
const voteUn = (resolution, un, relations = {}, proposerRelation = 0) => decideResolutionVote({
  ...summarizeResolution({ proposerStateId: 9, ...resolution }, relationWorld(relations), un), proposerRelation
}, { ...params, aidMaxWealthRatio: 1 }).vote;

test('pomoc bogatijoj drzavi od prosjeka clanica ili preko UN trezora je protiv', () => {
  const rich = decideResolutionVote({ ...summarizeResolution({ proposerStateId: 9, ...aid(9, 100000) }, world, { budgets, treasuryBudget: 700000 }) }, { ...params, aidMaxWealthRatio: 1 });
  assert.equal(rich.vote, 'no');
  assert.match(rich.reason, /bogatiji od prosjeka/);
  assert.equal(voteUn(aid(9, 1000000), { budgets: new Map(), treasuryBudget: 700000 }), 'no');
});

test('pomoc siromasnijoj drzavi, nama, savezniku ili prijatelju je za; neprijatelju protiv', () => {
  const poor = new Map([[1, 300000], [9, 100000], [3, 2000000]]);
  assert.equal(voteUn(aid(9, 100000), { budgets: poor, treasuryBudget: 700000 }), 'yes');
  assert.equal(voteUn(aid(1, 1e9), { budgets, treasuryBudget: 0 }), 'yes');
  assert.equal(voteUn(aid(2, 1e9), { budgets, treasuryBudget: 0 }), 'yes');
  assert.equal(voteUn(aid(9, 1e9), { budgets, treasuryBudget: 0 }, { 9: 50 }), 'yes');
  assert.equal(voteUn(aid(3, 100), { budgets, treasuryBudget: 700000 }, {}, 80), 'no');
});

test('mandat UN vojske i obaveza ulaska u rat: protiv kada idu protiv nas ili saveznika, za kada idu protiv neprijatelja', () => {
  const wars = [{ warId: 7, sides: { A: [3], B: [1] } }, { warId: 8, sides: { A: [2], B: [5] } }];
  assert.equal(voteUn({ warMandate: { warId: 7, side: 'A' } }, { wars }, {}, 80), 'no');
  assert.equal(voteUn({ warMandate: { warId: 7, side: 'B' } }, { wars }, {}, -80), 'yes');
  assert.equal(voteUn({ measures: [{ measureType: 'war_entry', warId: 8, warSide: 'B', states: [{ stateId: 6 }] }] }, { wars }), 'no');
});

test('mjera protiv prijateljske drzave (ne saveznika) je protiv', () => {
  const sanction = { measures: [{ measureType: 'financial_sanctions', states: [{ stateId: 6 }] }] };
  assert.equal(voteUn(sanction, {}, { 6: 40 }, 60), 'no');
  assert.equal(voteUn(sanction, {}, { 6: -10 }), 'yes');
});

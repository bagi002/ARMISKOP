import assert from 'node:assert/strict';
import test from 'node:test';
import { decideResolutionVote, summarizeResolution } from '../../shared/government/index.js';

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
  assert.equal(vote({ rules: [taxRule(5)] }, 40), 'yes');
  assert.equal(vote({}, -40), 'no');
  assert.equal(vote({}), 'yes');
  assert.equal(vote({ rules: [{ type: 'market_embargo', targetScope: 'global' }] }), 'no');
});

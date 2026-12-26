import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUnResolutionPayload, decideResolutionVote, liveGlobalTaxPercent, pickUnProposal, summarizeResolution
} from '../../../shared/government/index.js';
import { normalizeResolutionPayload } from '../../src/services/simulationUnResolutionValidation.js';

// REQ-SW-717: UN bez takse nema prihod; AI ministar spoljnih poslova predlaze taksu koju i sam prihvata.
const world = { stateId: 1, stateName: 'Grcka', ownStates: new Set([1]), allies: new Set(), enemies: new Set(), relationOf: () => -60 };
const params = { proposeUnTax: true, acceptUnTaxPercent: 1, unTreasuryTurns: 8, resolutionVoteRelation: 20, resolutionAgainstRelation: -20 };
const members = [{ stateId: 1, budget: 1_000_000 }, { stateId: 2, budget: 3_000_000 }];
const taxResolution = (status, amount = 1) => ({ status, isRevoked: false, rules: [{ type: 'un_tax', targetScope: 'global', amount }] });

test('BALKANIKA: prazan UN trezor bez takse -> predlog UN takse 1%', () => {
  const proposal = pickUnProposal(world, params, { memberStates: members, resolutions: [], treasuryBudget: 0 }, []);
  assert.equal(proposal.type, 'un_tax');
  assert.equal(proposal.percent, 1);
  const payload = normalizeResolutionPayload(buildUnResolutionPayload(world, proposal));
  assert.equal(payload.rules[0].type, 'un_tax');
  assert.equal(payload.rules[0].targetScope, 'global');
  assert.equal(payload.rules[0].amount, 1);
});

test('nema dupliranja: vazeca ili taksa na glasanju, pun trezor, iskljucen parametar', () => {
  const snapshot = (resolutions, treasuryBudget = 0) => ({ memberStates: members, resolutions, treasuryBudget });
  assert.equal(liveGlobalTaxPercent(snapshot([taxResolution('adopted'), taxResolution('rejected', 3)])), 1);
  assert.equal(pickUnProposal(world, params, snapshot([taxResolution('pending')]), []), null);
  assert.equal(pickUnProposal(world, params, snapshot([taxResolution('adopted')]), []), null);
  assert.equal(pickUnProposal(world, params, snapshot([], 10_000_000), []), null);
  assert.equal(pickUnProposal(world, { ...params, proposeUnTax: false }, snapshot([]), []), null);
  assert.equal(pickUnProposal(world, { ...params, acceptUnTaxPercent: 0 }, snapshot([]), []), null);
  // Opozvana taksa se ne racuna: predlaze novu.
  assert.equal(pickUnProposal(world, params, snapshot([{ ...taxResolution('adopted'), isRevoked: true }]), []).type, 'un_tax');
});

test('cista UN taksa u granici prolazi i kod loseg odnosa sa predlagacem', () => {
  const summary = summarizeResolution({ proposerStateId: 9, rules: [{ type: 'un_tax', targetScope: 'global', amount: 1 }] }, world);
  assert.equal(decideResolutionVote({ ...summary, proposerRelation: -60 }, params).vote, 'yes');
  const high = summarizeResolution({ proposerStateId: 9, rules: [{ type: 'un_tax', targetScope: 'global', amount: 5 }] }, world);
  assert.equal(decideResolutionVote({ ...high, proposerRelation: 80 }, params).vote, 'no');
});

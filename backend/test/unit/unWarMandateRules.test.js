import assert from 'node:assert/strict';
import test from 'node:test';
import { decideResolutionVote, pickUnProposal, summarizeResolution } from '../../../shared/government/index.js';
import { evaluateWarMandate } from '../../../shared/un/warMandateRules.js';

// Issue #157: rat 32 simulacije 253 - SFRJ (1) na strani A, Makedonija (2) proglasila nezavisnost, strana B.
const noViolations = { A: [], B: [] };
const independenceWar = { warId: 32, name: 'Rat za nezavisnost', sides: { A: [1], B: [2] }, parentSide: 'A', violations: noViolations };
const plainWar = { warId: 40, name: 'Rat', sides: { A: [1], B: [2] }, parentSide: null, violations: noViolations };
const breach = [{ stateId: 1, text: 'pakt prekrsen' }];
const stateNames = new Map([[1, 'SFRJ'], [2, 'Makedonija'], [5, 'Rumunija']]);
const worldOf = (stateId, enemies = []) => ({
  stateId, stateName: stateNames.get(stateId), ownStates: new Set([stateId]), allies: new Set(), enemies: new Set(enemies),
  stateNames, relationOf: () => 0
});
const params = { resolutionVoteRelation: 20, resolutionAgainstRelation: -20, acceptUnTaxPercent: 1 };
const voteOf = (resolution, un, proposerRelation = 0, world = worldOf(5)) => decideResolutionVote({
  ...summarizeResolution({ proposerStateId: 9, ...resolution }, world, un), proposerRelation
}, params);

test('pravila mandata: tampon je dozvoljen, napad trazi povredu, maticna drzava nema podrsku', () => {
  assert.equal(evaluateWarMandate(plainWar, { side: 'A', missionMode: 'defend_only' }).allowed, true);
  assert.equal(evaluateWarMandate(plainWar, { side: 'B', missionMode: 'full_support' }).code, 'un_mandate_violation_required');
  assert.equal(evaluateWarMandate(plainWar, { side: 'B', missionMode: 'restore_territory' }).code, 'un_mandate_violation_required');
  const provoked = { ...plainWar, violations: { A: breach, B: [] } };
  assert.equal(evaluateWarMandate(provoked, { side: 'B', missionMode: 'full_support' }).allowed, true);
  assert.equal(evaluateWarMandate(provoked, { side: 'A', missionMode: 'full_support' }).allowed, false, 'vlastita povreda ne opravdava napad');
  const seceded = { ...independenceWar, violations: { A: [], B: breach } };
  assert.equal(evaluateWarMandate(seceded, { side: 'A', missionMode: 'defend_only' }).code, 'un_mandate_parent_side');
  assert.equal(evaluateWarMandate(seceded, { side: 'A', missionMode: 'full_support' }).code, 'un_mandate_parent_side');
  assert.equal(evaluateWarMandate(independenceWar, { side: 'B', missionMode: 'defend_only' }).allowed, true);
});

test('AI: SFRJ ne trazi mandat protiv otcijepljene drzave, a Makedonija trazi samo odbranu', () => {
  const snapshot = { resolutions: [], treasuryBudget: 0, memberStates: [] };
  const points = new Map([[1, 900], [2, 100]]);
  const only = { proposeWarMandate: true, autoProposeInConflict: false };
  assert.notEqual(pickUnProposal(worldOf(1, [2]), only, snapshot, [independenceWar], points)?.type, 'mandate');
  const strongRepublic = pickUnProposal(worldOf(2, [1]), only, snapshot, [independenceWar], new Map([[1, 1], [2, 900]]));
  assert.equal(strongRepublic.side, 'B');
  assert.equal(strongRepublic.missionMode, 'defend_only');
});

test('AI glasa protiv mandata i obaveze ulaska u rat na strani maticne drzave i uz dobar odnos sa predlagacem', () => {
  const un = { wars: [independenceWar, plainWar] };
  assert.equal(voteOf({ warMandate: { warId: 32, side: 'A', missionMode: 'full_support' } }, un, 56).vote, 'no');
  assert.equal(voteOf({ measures: [{ measureType: 'war_entry', warId: 32, warSide: 'A', states: [{ stateId: 7 }] }] }, un, 56).vote, 'no');
  assert.equal(voteOf({ warMandate: { warId: 40, side: 'A', missionMode: 'full_support' } }, un, 56).vote, 'no');
  assert.equal(voteOf({ warMandate: { warId: 32, side: 'B', missionMode: 'defend_only' } }, un, 56).vote, 'yes');
});

test('AI podrzava ukidanje ranijeg mandata koji krsi pravila, osim drzave koju taj mandat podrzava', () => {
  const old = { id: 97, status: 'adopted', warMandate: { warId: 32, side: 'A', missionMode: 'full_support' } };
  const un = { wars: [independenceWar], resolutions: [old] };
  const repeal = { proposerStateId: 2, resolutionKind: 'repeal', supersedes: [{ resolutionId: 97 }] };
  assert.equal(voteOf(repeal, un, -50).vote, 'yes');
  assert.equal(voteOf(repeal, un, -50, worldOf(1, [2])).vote, 'no');
  const fine = { ...old, warMandate: { warId: 32, side: 'B', missionMode: 'defend_only' } };
  assert.equal(voteOf(repeal, { ...un, resolutions: [fine] }, -50).vote, 'no');
});

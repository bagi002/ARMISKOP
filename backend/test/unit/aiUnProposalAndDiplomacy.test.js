import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decideMembershipVote,
  decideResolutionVote,
  decideTreatyOffer,
  pickMissionMode,
  pickTreatyProposal,
  pickUnProposal,
  summarizeResolution
} from '../../../shared/government/index.js';

const world = {
  stateId: 1,
  stateName: 'Mi',
  ownStates: new Set([1]),
  allies: new Set([2]),
  enemies: new Set([3]),
  stateNames: new Map([[1, 'Mi'], [2, 'Saveznik'], [3, 'Neprijatelj'], [4, 'Treci']])
};

const emptySnapshot = { resolutions: [], treasuryBudget: 0, memberStates: [] };

test('AI u ratu predlaze mandat na nasoj strani sa tipom misije po snazi', () => {
  const wars = [{ warId: 10, name: 'Rat X', sides: { A: [3], B: [1, 2] } }];
  const weak = pickUnProposal(world, { proposeWarMandate: true }, emptySnapshot, wars, new Map([[1, 100], [3, 400]]));
  assert.equal(weak.type, 'mandate');
  assert.equal(weak.side, 'B');
  assert.equal(weak.missionMode, 'defend_only');

  const points = new Map([[1, 500], [3, 100]]);
  const strong = pickUnProposal(world, { proposeWarMandate: true }, emptySnapshot, wars, points);
  assert.equal(strong.missionMode, 'defend_only', 'bez teske povrede UN samo brani (REQ-SW-782)');

  const provoked = [{ ...wars[0], violations: { A: [{ stateId: 3, text: 'pakt prekrsen' }], B: [] } }];
  assert.equal(pickUnProposal(world, { proposeWarMandate: true }, emptySnapshot, provoked, points).missionMode, 'full_support');
});

test('AI predlaze sankcije, pa embargo, pa mirovnu misiju', () => {
  const wars = [{ warId: 10, name: 'Rat X', sides: { A: [3], B: [1] } }];
  const points = new Map([[1, 200], [3, 150]]);
  const sanctions = pickUnProposal(world, { proposeSanctions: true, autoProposeInConflict: false }, emptySnapshot, wars, points);
  assert.equal(sanctions.type, 'sanctions');
  assert.equal(sanctions.targetId, 3);

  const withSanction = {
    resolutions: [{
      status: 'pending',
      measures: [{ measureType: 'financial_sanctions', states: [{ stateId: 3 }] }]
    }]
  };
  const embargo = pickUnProposal(world, { proposeSanctions: true, autoProposeInConflict: false }, withSanction, wars, points);
  assert.equal(embargo.type, 'embargo');

  const covered = {
    resolutions: [{
      status: 'adopted',
      isRevoked: false,
      warMandate: { warId: 10, side: 'B' },
      measures: [
        { measureType: 'financial_sanctions', states: [{ stateId: 3 }] },
        { measureType: 'arms_trade_embargo', states: [{ stateId: 3 }] }
      ]
    }]
  };
  const pk = pickUnProposal(
    world,
    { proposePeacekeeping: true, peacekeepingDurationTurns: 8, autoProposeInConflict: false },
    covered,
    wars,
    points
  );
  assert.equal(pk.type, 'peacekeeping');
  assert.equal(pk.durationTurns, 8);
});

test('autoProposeInConflict predlaze i kad su zastavice iskljucene', () => {
  const wars = [{ warId: 10, name: 'Rat X', sides: { A: [3], B: [1] } }];
  const action = pickUnProposal(
    world,
    { proposeWarMandate: false, proposeSanctions: false, proposeRepeal: false, proposePeacekeeping: false },
    emptySnapshot,
    wars,
    new Map([[1, 200], [3, 100]])
  );
  assert.ok(action);
  assert.equal(action.type, 'mandate');
});

test('pickMissionMode pragovi', () => {
  assert.equal(pickMissionMode(0.5), 'defend_only');
  assert.equal(pickMissionMode(0.9), 'restore_territory');
  assert.equal(pickMissionMode(1.5), 'full_support');
});

test('prazna rezolucija sa neutralnim odnosom: uzdrzan (REQ-SW-565)', () => {
  const summary = { ...summarizeResolution({ proposerStateId: 9 }, world), proposerRelation: 0 };
  const verdict = decideResolutionVote(summary, { resolutionVoteRelation: 20, resolutionAgainstRelation: -20, acceptUnTaxPercent: 1 });
  assert.equal(verdict.vote, 'none');
});

test('mirovna misija u ratu: za', () => {
  const summary = {
    ...summarizeResolution({ proposerStateId: 9, peacekeepingMission: { durationTurns: 12 } }, world),
    proposerRelation: 0
  };
  const verdict = decideResolutionVote(summary, { resolutionVoteRelation: 20, resolutionAgainstRelation: -20, acceptUnTaxPercent: 1 });
  assert.equal(verdict.vote, 'yes');
});

test('clanstvo UN: neprijatelj i saveznik', () => {
  assert.equal(decideMembershipVote(80, { membershipVoteRelation: 0 }, { isEnemy: true }).vote, 'no');
  assert.equal(decideMembershipVote(-10, { membershipVoteRelation: 0 }, { isAlly: true }).vote, 'yes');
  assert.equal(decideMembershipVote(-5, { membershipVoteRelation: 0 }).vote, 'no');
});

test('savez: odbija neprijatelja; prednost zajednickom neprijatelju', () => {
  assert.equal(decideTreatyOffer('alliance', 90, { allianceRelation: 75, acceptMargin: 10 }, { isEnemy: true }).accept, false);
  const blockedWeaker = new Set(['non_aggression', 'trade', 'passage']);
  const pick = pickTreatyProposal([
    {
      stateId: 4, name: 'Daleki', relation: 80, blockedKinds: blockedWeaker, sharesBorder: false, sharedEnemyCount: 0
    },
    {
      stateId: 5, name: 'Susjed', relation: 76, blockedKinds: blockedWeaker, sharesBorder: true, sharedEnemyCount: 1
    }
  ], {
    nonAggressionRelation: 20, tradeRelation: 30, passageRelation: 50, allianceRelation: 75, acceptMargin: 10
  });
  assert.equal(pick.stateId, 5);
  assert.equal(pick.kind, 'alliance');
});

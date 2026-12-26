import assert from 'node:assert/strict';
import test from 'node:test';
import {
  UPRISING_LEGITIMACY_MONTHS, UPRISING_MEDIATION_INTERVAL_TURNS, UPRISING_PROLONGED_WAR_MONTHS,
  assessUprisingLegitimacy, decideUprisingSettlement, isUprisingLosing, isUprisingMediationDue,
  isUprisingSettlementDue, tallyUprisingJoinVotes
} from '../../../shared/confederation/index.js';
import { decideConfederationJoin, planConfederation } from '../../../shared/government/foreignConsentPolicy.js';

// Issue #158: konfederacija ponavlja posredovanje i predug rat rjesava prijemom legitimnog ustanka.
test('REQ-SW-795: posredovanje se ponavlja na svakih 4 poteza', () => {
  assert.equal(UPRISING_MEDIATION_INTERVAL_TURNS, 4);
  assert.equal(isUprisingMediationDue({ lastOfferTurn: null, turnNumber: 10 }), true);
  assert.equal(isUprisingMediationDue({ lastOfferTurn: 10, turnNumber: 13 }), false);
  assert.equal(isUprisingMediationDue({ lastOfferTurn: 10, turnNumber: 14 }), true);
});

test('REQ-SW-795: legitimitet trazi 12 mjeseci, grad iz ustanka i da ustanici ne gube rat', () => {
  assert.equal(UPRISING_LEGITIMACY_MONTHS, 12);
  assert.equal(assessUprisingLegitimacy({ elapsedMonths: 11, heldCityCount: 2 }).legitimate, false);
  assert.equal(assessUprisingLegitimacy({ elapsedMonths: 40, heldCityCount: 0 }).legitimate, false);
  assert.equal(assessUprisingLegitimacy({ elapsedMonths: 40, heldCityCount: 2, losing: true }).legitimate, false);
  assert.equal(assessUprisingLegitimacy({ elapsedMonths: 12, heldCityCount: 1 }).legitimate, true);
  const history = [10, 9, 9, 9, 9].map((territory, turnNumber) => ({ turnNumber, territory }));
  assert.equal(isUprisingLosing(history), true);
  assert.equal(isUprisingLosing([...history, { turnNumber: 5, territory: 9 }]), false);
  assert.equal(isUprisingLosing([{ turnNumber: 0, territory: 5 }]), false);
});

test('REQ-SW-796: predug rat legitimnog ustanka donosi rjesenje; Hrvatska koja pobjedjuje ga ne prima', () => {
  assert.equal(isUprisingSettlementDue({ elapsedMonths: UPRISING_PROLONGED_WAR_MONTHS - 1, legitimate: true }), false);
  assert.equal(isUprisingSettlementDue({ elapsedMonths: UPRISING_PROLONGED_WAR_MONTHS, legitimate: true }), true);
  assert.equal(isUprisingSettlementDue({ elapsedMonths: 90, legitimate: false }), false);
  assert.equal(decideUprisingSettlement({ role: 'rebel', legitimate: true }).accept, true);
  assert.equal(decideUprisingSettlement({ role: 'target', legitimate: true, reason: 'x' }).accept, true);
  assert.equal(decideUprisingSettlement({ role: 'target', legitimate: false, reason: 'gube' }).accept, false);
});

test('REQ-SW-797: napadnuta clanica nema veto, dovoljna je polovina ostalih, glas igraca je slobodan', () => {
  const tally = tallyUprisingJoinVotes([
    { stateId: 1, name: 'Srbija', support: 100, playerVote: 'open' },
    { stateId: 2, name: 'Crna Gora', support: 6 },
    { stateId: 3, name: 'BiH', support: -4.5 },
    { stateId: 4, name: 'Slovenija', support: -19 },
    { stateId: 5, name: 'Hrvatska', support: -100, isAttacked: true }
  ]);
  assert.deepEqual(tally.ballots.map((ballot) => ballot.vote), ['open', 'yes', 'no', 'no']);
  assert.equal(tally.needed, 2);
  assert.equal(tally.passed, false);
  assert.equal(tally.canPass, true);
  const withPlayer = tallyUprisingJoinVotes([{ stateId: 1, name: 'Srbija', support: 0, playerVote: 'yes' }, { stateId: 2, name: 'CG', support: 6, atWar: true }]);
  assert.equal(withPlayer.passed, true);
});

test('REQ-SW-797: opsti prag odnosa ne vazi za ustanike, za strane drzave ostaje', () => {
  const uprisingTally = { ...tallyUprisingJoinVotes([{ stateId: 2, name: 'CG', support: 6 }]) };
  assert.equal(decideConfederationJoin({ relation: 2.8, sameNation: true, tally: uprisingTally }, { confederationRelation: 50 }).accept, true);
  const foreignTally = { passed: true, ballots: [], yes: 3, total: 3, needed: 2, allFriendly: true };
  assert.equal(decideConfederationJoin({ relation: 2.8, sameNation: true, tally: foreignTally }, { confederationRelation: 50 }).accept, false);
  const params = { joinConfederation: true, joinRelation: 60, contributionPercent: 10 };
  const plan = planConfederation({
    membership: null, pendingJoin: false,
    candidates: [{ stateId: 9, name: 'SFRJ', relation: 2.8, sameNation: true, tally: uprisingTally }]
  }, params);
  assert.equal(plan.action, 'join');
  const foreign = planConfederation({
    membership: null, pendingJoin: false,
    candidates: [{ stateId: 9, name: 'SFRJ', relation: 2.8, sameNation: true, tally: foreignTally }]
  }, params);
  assert.equal(foreign.action, null);
});

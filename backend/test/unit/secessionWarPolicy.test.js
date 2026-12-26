import test from 'node:test';
import assert from 'node:assert/strict';
import { assessSecessionWar, decideIndependenceResponse, resolveSecessionPeace } from '../../../shared/confederation/index.js';
import { assessWar, decideCeasefireOffer, hasDecisiveLead } from '../../../shared/government/index.js';

// REQ-SW-760 i REQ-SW-763 (Issue #112): odgovor KF na otcjepljenje i ko smije da potpise mir u tom ratu.
const strong = { federalPoints: 27000, republicPoints: 460, kinShare: 0.15, atWar: false };
const terms = { independencePassageTurns: 4, independenceSplitPercent: 30 };

test('jaka KF ratuje i kada odnos nije katastrofalan (Hrvatska, odnos -4)', () => {
  assert.equal(decideIndependenceResponse({ relation: -4, force: strong }, terms).response, 'war');
  assert.equal(decideIndependenceResponse({ relation: -4 }, terms).response, 'peaceful');
});

test('mir samo bez nadmoci, uz prijateljstvo ili kada je drugi front bez nase manjine', () => {
  assert.equal(assessSecessionWar({ relation: -4, force: { ...strong, republicPoints: 26000 } }).peaceful, true);
  assert.equal(assessSecessionWar({ relation: 30, force: strong }).peaceful, true);
  assert.equal(assessSecessionWar({ relation: -4, force: { ...strong, atWar: true } }).peaceful, false);
  assert.equal(assessSecessionWar({ relation: -4, force: { ...strong, atWar: true, kinShare: 0.02 } }).peaceful, true);
  assert.equal(assessSecessionWar({ relation: -20, force: { ...strong, atWar: true, kinShare: 0.02 } }).peaceful, false);
  assert.equal(assessSecessionWar({ relation: 0, force: { ...strong, republicPoints: 0 } }).peaceful, false);
});

test('clanica ne potpisuje separatni mir u ratu za nezavisnost', () => {
  const rule = (fromId, toId, crisis = { confederationStateId: 1, republicStateId: 2 }, sides = { A: [1, 3], B: [2] }) => (
    resolveSecessionPeace({ crisis, memberIds: [3], sides, fromId, toId }).allowed
  );
  assert.equal(rule(2, 3), false);
  assert.equal(rule(3, 2), false);
  assert.equal(rule(2, 1), true);
  assert.equal(rule(1, 2), true);
  // Obican rat i rat iz kojeg je KF vec izasla nemaju ogranicenje.
  assert.equal(rule(2, 3, null), true);
  assert.equal(rule(2, 3, { confederationStateId: 1, republicStateId: 2 }, { A: [3], B: [2] }), true);
});

test('visestruko jaca drzava ne prihvata mir zbog nekoliko poteza gubitka rubnih celija', () => {
  const params = { losingTurns: 4, lostTerritoryPercent: 20 };
  const history = [100, 99.9, 99.8, 99.7, 99.6].map((territory, index) => ({ turnNumber: index, territory }));
  const assessment = assessWar({ history, warStartTurn: 0, militaryBalance: 100 }, params);
  assert.equal(assessment.lost, true);
  const occupation = { weHold: 0, theyHold: 12 };
  assert.equal(decideCeasefireOffer({ history, assessment, ...occupation, ourPoints: 900, theirPoints: 100 }, params).accept, false);
  assert.equal(decideCeasefireOffer({ history, assessment, ...occupation, ourPoints: 200, theirPoints: 100 }, params).accept, true);
  assert.equal(hasDecisiveLead(0, 0), false);
});

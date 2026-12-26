import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessWar, decideCeasefireOffer, evaluatePeaceTerms, shouldOfferDefeatPeace
} from '../../../shared/government/index.js';

const params = { losingTurns: 3, lostTerritoryPercent: 20 };

function history(entries) {
  return entries.map(([turnNumber, territory]) => ({ turnNumber, territory }));
}

// REQ-SW-563: pobjednik sa minusom u kasi Vojska ne prihvata prazan CF.
test('kasa u minusu sama ne znaci poraz', () => {
  const assessment = assessWar({
    history: history([[40, 30000], [50, 30000], [60, 30000]]),
    warStartTurn: 40,
    militaryBalance: -5000
  }, params);
  assert.equal(assessment.lost, false);
  assert.equal(assessment.cashStrained, true);
  assert.ok(assessment.reasons.some((reason) => /kasa Vojska/.test(reason)));
});

test('drzava sa prednoscu na terenu odbija CF i kad misli da gubi', () => {
  const verdict = decideCeasefireOffer({
    history: history([[40, 30000], [50, 28000], [60, 26000]]),
    assessment: { lost: true, reasons: ['izgubljeno 30% teritorije od pocetka rata', 'kasa Vojska je u minusu'] },
    weHold: 260,
    theyHold: 0
  }, params);
  assert.equal(verdict.accept, false);
  assert.match(verdict.reason, /prednost na terenu/);
});

test('foreign odbija prazan CF dok drzimo prednost i kad weLost=true', () => {
  const reject = evaluatePeaceTerms(
    { template: 'ceasefire', ceasefireTurns: 8, reparationsPercent: 0, reparationsTurns: 0 },
    { weHold: 262, theyHold: 0, weLost: true },
    { acceptReparationsPercent: 20, rejectKeepOccupied: true }
  );
  assert.equal(reject.verdict, 'reject');
  assert.match(reject.reason, /prednost/);
});

test('ne nudi poraz dok osvaja teritoriju natrag', () => {
  const assessment = assessWar({
    history: history([[43, 56594], [48, 26294], [64, 26894], [68, 26894], [72, 30000]]),
    warStartTurn: 43,
    militaryBalance: 1000
  }, params);
  assert.equal(assessment.lost, true);
  assert.equal(
    shouldOfferDefeatPeace(assessment, history([[68, 26894], [69, 27000], [70, 28000], [71, 29000], [72, 30000]]), { weHold: 40, theyHold: 200 }, params),
    false
  );
});

test('nudi poraz kad stvarno tone bez prednosti', () => {
  const hist = history([[50, 50000], [51, 48000], [52, 46000], [53, 44000], [54, 42000]]);
  const assessment = assessWar({ history: hist, warStartTurn: 50, militaryBalance: 100 }, params);
  assert.equal(assessment.lost, true);
  assert.equal(shouldOfferDefeatPeace(assessment, hist, { weHold: 0, theyHold: 100 }, params), true);
});

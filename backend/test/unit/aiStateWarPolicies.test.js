import test from 'node:test';
import assert from 'node:assert/strict';
import { computeWarTension } from '../../../shared/government/warTensionPolicy.js';
import {
  assessStalemate, assessVictory, buildStalemateTerms, buildVictoryTerms, isOfferCoolingDown, pickPeaceTarget
} from '../../../shared/government/warEndPolicy.js';
import { decideCeasefireOffer } from '../../../shared/government/peacePolicy.js';
import { evaluatePeaceTerms } from '../../../shared/government/peaceTermsPolicy.js';
import { decideUltimatum } from '../../../shared/government/foreignTreatyPolicy.js';

// AI drzava: slabost u napetosti, pat, iscrpljenost i ponuda pobjednika (REQ-SW-418, REQ-SW-472, REQ-SW-473).
const tensionBase = { relation: -60, casusBelli: ['nasa teritorija'], militaristic: false, pact: false, unRestricted: false, poorFunds: false };

test('slabija drzava dobija kaznu napetosti, puna kazna na pola snage', () => {
  const even = computeWarTension({ ...tensionBase, superiority: 1 });
  const half = computeWarTension({ ...tensionBase, superiority: 0.5 });
  const quarter = computeWarTension({ ...tensionBase, superiority: 0.25 });
  assert.equal(even.value, 36);
  assert.equal(half.value, 6);
  assert.equal(quarter.value, 6);
  assert.ok(half.parts.some((part) => part.label.startsWith('slabija vojska') && part.value === -30));
});

test('jaca drzava nema kaznu, a oznaka nadmoci navodi saveznike mete', () => {
  const strong = computeWarTension({ ...tensionBase, superiority: 1.5, targetAllies: 2 });
  assert.equal(strong.value, 46);
  assert.ok(strong.parts.some((part) => part.label === 'nadmoć 1.5x (sa 2 saveznika mete)'));
  assert.ok(!strong.parts.some((part) => part.label.startsWith('slabija vojska')));
});

const peaceParams = { stalemateTurns: 6, exhaustionTurns: 24, offerVictoryPeace: true, ceasefireTurns: 8, victoryReparationsPercent: 5 };
const flat = (from, to, territory) => Array.from({ length: to - from + 1 }, (_, index) => ({ turnNumber: from + index, territory }));

test('pat pozicija: teritorija se zadati broj poteza ne mijenja', () => {
  const result = assessStalemate({ history: flat(9, 20, 100), warStartTurn: 10, turnNumber: 20 }, peaceParams);
  assert.equal(result.stalled, true);
  assert.match(result.reason, /front miruje 6 poteza/);
});

test('front koji se pomjera nije pat, a kratak rat jos nije pat', () => {
  const moving = [...flat(9, 16, 100), { turnNumber: 17, territory: 95 }, ...flat(18, 20, 90)];
  assert.equal(assessStalemate({ history: moving, warStartTurn: 10, turnNumber: 20 }, peaceParams).stalled, false);
  assert.equal(assessStalemate({ history: flat(17, 20, 100), warStartTurn: 18, turnNumber: 20 }, peaceParams).stalled, false);
});

test('iscrpljenost vazi i kada se front pomjera; 0 iskljucuje pat', () => {
  const moving = [{ turnNumber: 0, territory: 100 }, { turnNumber: 30, territory: 50 }];
  assert.equal(assessStalemate({ history: moving, warStartTurn: 1, turnNumber: 30 }, peaceParams).stalled, true);
  const off = { ...peaceParams, stalemateTurns: 0, exhaustionTurns: 0 };
  assert.equal(assessStalemate({ history: flat(0, 40, 100), warStartTurn: 1, turnNumber: 40 }, off).stalled, false);
});

test('pobjednik nudi mir kada protivnik gubi rat, a mi drzimo njegovu teritoriju', () => {
  const lost = { lost: true, reasons: ['izgubljeno 30% teritorije od pocetka rata'] };
  assert.equal(assessVictory({ opponent: lost, weHold: 12, weLost: false }, peaceParams).victory, true);
  assert.equal(assessVictory({ opponent: lost, weHold: 0, weLost: false }, peaceParams).victory, false);
  assert.equal(assessVictory({ opponent: { lost: false, reasons: [] }, weHold: 12, weLost: false }, peaceParams).victory, false);
  assert.equal(assessVictory({ opponent: lost, weHold: 12, weLost: false }, { ...peaceParams, offerVictoryPeace: false }).victory, false);
  assert.deepEqual(buildVictoryTerms(peaceParams), {
    template: 'keep_occupied',
    ceasefireTurns: 8,
    reparationsPercent: 5,
    reparationsTurns: 8,
    reparationsPayer: 'receiver'
  });
});

test('pat sa prednoscu na terenu nudi zadrzi okupirano (REQ-SW-545)', () => {
  const even = buildStalemateTerms(peaceParams, { weHold: 2, theyHold: 2 });
  assert.equal(even.template, 'ceasefire');
  const ahead = buildStalemateTerms(peaceParams, { weHold: 10, theyHold: 2 });
  assert.equal(ahead.template, 'keep_occupied');
  assert.equal(ahead.reparationsPercent, 3);
  assert.equal(ahead.reparationsPayer, 'receiver');
});

test('gubitnik nudi onome ko drzi najvise nase teritorije, pobjednik onome cije drzimo najvise', () => {
  const opponents = [
    { stateId: 2, weHold: 1, theyHold: 9, points: 100 },
    { stateId: 3, weHold: 7, theyHold: 2, points: 900 }
  ];
  assert.equal(pickPeaceTarget(opponents, 'loss').stateId, 2);
  assert.equal(pickPeaceTarget(opponents, 'victory').stateId, 3);
  assert.equal(pickPeaceTarget([], 'loss'), null);
});

test('posle ponude pata drzava ceka tri poteza', () => {
  const offers = [{ createdTurn: 18, payload: { warId: 4, fromStateId: 1 } }];
  assert.equal(isOfferCoolingDown(offers, { warId: 4, fromStateId: 1, turnNumber: 20 }), true);
  assert.equal(isOfferCoolingDown(offers, { warId: 4, fromStateId: 1, turnNumber: 21 }), false);
  assert.equal(isOfferCoolingDown(offers, { warId: 5, fromStateId: 1, turnNumber: 20 }), false);
});

test('ultimatum bez vojske posiljaoca se odbija', () => {
  const verdict = decideUltimatum({ demand: { type: 'money', amount: 1 }, senderPoints: 0, ourPoints: 10, budget: 100 }, { yieldStrengthPercent: 150, maxMoneyPercent: 10 });
  assert.deepEqual(verdict, { accept: false, reason: 'pošiljalac nema vojsku' });
});

const ceasefireParams = { losingTurns: 3, lostTerritoryPercent: 20 };

test('premijer sa prednoscu na terenu odbija stagnacijski prekid vatre (REQ-SW-547)', () => {
  const history = flat(1, 10, 100);
  const assessment = { lost: false, reasons: [] };
  const ahead = decideCeasefireOffer({ history, assessment, weHold: 12, theyHold: 2 }, ceasefireParams);
  assert.equal(ahead.accept, false);
  assert.match(ahead.reason, /prednost na terenu/);
  const even = decideCeasefireOffer({ history, assessment, weHold: 0, theyHold: 0 }, ceasefireParams);
  assert.equal(even.accept, true);
});

test('foreign odbija prazan ceasefire dok drzimo prednost (REQ-SW-547)', () => {
  const params = { acceptReparationsPercent: 20, rejectKeepOccupied: true };
  const reject = evaluatePeaceTerms(
    { template: 'ceasefire', ceasefireTurns: 4, reparationsPercent: 0, reparationsTurns: 0 },
    { weHold: 8, theyHold: 1, weLost: false },
    params
  );
  assert.equal(reject.verdict, 'reject');
  const keep = evaluatePeaceTerms(
    { template: 'keep_occupied', ceasefireTurns: 4, reparationsPercent: 0, reparationsTurns: 0 },
    { weHold: 8, theyHold: 1, weLost: false },
    params
  );
  assert.equal(keep.verdict, 'favorable');
});

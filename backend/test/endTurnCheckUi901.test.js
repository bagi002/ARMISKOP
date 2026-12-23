import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_EXPIRING_ITEMS, resolveExpiringTurnItems } from '../../frontend/src/utils/endTurnCheckUi.js';

test('bez učitanog spiska ili broja poteza provjera ne blokira potez (#901)', () => {
  assert.deepEqual(resolveExpiringTurnItems({ summary: null, simulationId: 7, turnNumber: 27 }), { items: [], total: 0, extraCount: 0 });
  assert.deepEqual(resolveExpiringTurnItems({ summary: { counts: {} }, simulationId: 7, turnNumber: null }), { items: [], total: 0, extraCount: 0 });
});

test('bira samo stavke koje stvarno ističu u tekućem potezu, bez savjeta i ratova (#901)', () => {
  const summary = {
    counts: { pendingDecisions: 3, incomingOffers: 1 },
    decisions: [
      { id: 1, stateId: 5, stateName: 'Srbija', summary: 'Ističe sad', expiresTurn: 27, kind: 'exile_unit_formation' },
      { id: 2, stateId: 5, stateName: 'Srbija', summary: 'Ističe kasnije', expiresTurn: 29, kind: 'exile_unit_formation' },
      { id: 3, stateId: 5, stateName: 'Srbija', summary: 'Savjet KF', expiresTurn: 27, kind: 'confederation_budget_request' }
    ],
    incomingMail: [
      { id: 'offer-9', title: 'Trgovina', fromName: 'Grčka', toStateId: 5, toName: 'Srbija', deadlineTurn: 27 }
    ],
    wars: [{ id: 10, name: 'Granični rat' }],
    warRecords: []
  };
  const result = resolveExpiringTurnItems({ summary, ownedIds: [5], playerId: 1, simulationId: 7, turnNumber: 27 });
  assert.equal(result.total, 2);
  assert.equal(result.extraCount, 0);
  assert.deepEqual(result.items.map((item) => item.key), ['decisions-1', 'offers-offer-9']);
});

test('prikazuje najviše 5 stavki i računa ostatak (#901)', () => {
  const decisions = Array.from({ length: 7 }, (_, index) => ({
    id: index + 1,
    stateId: 5,
    stateName: 'Srbija',
    summary: `Odluka ${index + 1}`,
    expiresTurn: 27,
    kind: 'exile_unit_formation'
  }));
  const result = resolveExpiringTurnItems({
    summary: { counts: { pendingDecisions: 7 }, decisions },
    ownedIds: [5],
    playerId: 1,
    simulationId: 7,
    turnNumber: 27
  });
  assert.equal(result.items.length, MAX_EXPIRING_ITEMS);
  assert.equal(result.total, 7);
  assert.equal(result.extraCount, 2);
});

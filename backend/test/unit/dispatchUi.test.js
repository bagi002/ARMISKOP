import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDispatchCount,
  resolveDossierKey,
  shouldAutoOpen,
  sortDispatches
} from '../../../frontend/src/utils/dispatchUi.js';

// Ladica depesa (REQ-SW-575): redosled, brojac, automatsko otvaranje i Enter u dosijeu.
test('depese idu po isticanju pa po starosti', () => {
  const sorted = sortDispatches([{ id: 3, expiresTurn: 5 }, { id: 1, expiresTurn: 7 }, { id: 2, expiresTurn: 5 }]);
  assert.deepEqual(sorted.map((entry) => entry.id), [2, 3, 1]);
  assert.deepEqual(sortDispatches(null), []);
});

test('brojac na ikoni', () => {
  assert.equal(formatDispatchCount(0), '');
  assert.equal(formatDispatchCount(4), '4');
  assert.equal(formatDispatchCount(12), '9+');
});

test('red se sam otvara jednom po potezu i samo kada ima odluka', () => {
  assert.equal(shouldAutoOpen({ turnNumber: 4, lastOpenedTurn: null, count: 2 }), true);
  assert.equal(shouldAutoOpen({ turnNumber: 4, lastOpenedTurn: '4', count: 2 }), false);
  assert.equal(shouldAutoOpen({ turnNumber: 5, lastOpenedTurn: '4', count: 0 }), false);
  assert.equal(shouldAutoOpen({ turnNumber: 5, lastOpenedTurn: '4', count: 1 }), true);
});

test('Enter potvrdjuje osim na kontrolama, dok traje obrada i za nezavisnost', () => {
  const decision = { id: 1, kind: 'declare_war' };
  assert.equal(resolveDossierKey({ key: 'Enter', targetTag: 'DIV', busy: false, decision }), 'confirm');
  assert.equal(resolveDossierKey({ key: 'Enter', targetTag: 'BUTTON', busy: false, decision }), null);
  assert.equal(resolveDossierKey({ key: 'Enter', targetTag: 'input', busy: false, decision }), null);
  assert.equal(resolveDossierKey({ key: 'Enter', targetTag: 'DIV', busy: true, decision }), null);
  assert.equal(resolveDossierKey({ key: 'Escape', targetTag: 'DIV', busy: false, decision }), null);
  assert.equal(resolveDossierKey({ key: 'Enter', targetTag: 'DIV', busy: false, decision: { kind: 'independence_response' } }), null);
});

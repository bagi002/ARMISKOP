import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_CHANGES,
  TURN_TRANSITION_MS,
  buildTurnChanges,
  buildTurnTransition,
  isTransitionSkipKey
} from '../../../frontend/src/utils/turnTransitionUi.js';

// Novi potez bez ponovnog ucitavanja stranice i prelazni ekran poteza (REQ-SW-577).
const FRONTEND_SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../frontend/src');

function state(id, name, values = {}) {
  return { id, name, startingBudgetEur: 1000, territoryKm2: 500, points: 10, soldierCount: 100, ...values };
}

const before = { name: 'Test', turnNumber: 12, currentMonth: 3, startYear: 1967, states: [state(1, 'Alfa'), state(2, 'Beta'), state(3, 'Gama')] };
const after = {
  ...before, turnNumber: 13, currentMonth: 4,
  states: [state(1, 'Alfa', { startingBudgetEur: 1500, territoryKm2: 450 }), state(2, 'Beta', { points: 12 })]
};

test('prelazni ekran: naslov, datum i promjene svih drzava u GM-u', () => {
  const transition = buildTurnTransition(before, after);
  assert.equal(transition.title, 'POTEZ 13');
  assert.ok(transition.subtitle.length > 0);
  const labels = transition.changes.map((change) => change.label);
  assert.deepEqual(labels, ['Budžet', 'Teritorija', 'Vojna snaga', 'Vojnici', 'Država nestala']);
  assert.equal(transition.changes[0].value, '-500 EUR', 'Gama nestaje, pa ukupan budzet pada');
  assert.equal(transition.changes[0].tone, 'red');
  assert.match(transition.changes[1].value, / km²$/);
  assert.equal(transition.changes.at(-1).value, 'Gama');
});

test('igrac vidi samo promjene svojih drzava, najvise MAX_CHANGES', () => {
  const mine = buildTurnChanges(before, after, { usesSeats: true, ownsState: (id) => id === 2 });
  assert.deepEqual(mine, [{ label: 'Vojna snaga', value: '+2 poena', tone: 'green' }]);
  assert.ok(buildTurnChanges(before, after).length <= MAX_CHANGES);
  const calm = buildTurnTransition(before, { ...before, turnNumber: 13 });
  assert.deepEqual(calm.changes, [{ label: 'Stanje', value: 'bez većih promjena', tone: 'neutral' }]);
  assert.equal(buildTurnTransition(before, null), null);
});

test('preskakanje i trajanje prelaza', () => {
  assert.ok(TURN_TRANSITION_MS >= 2000 && TURN_TRANSITION_MS <= 3000);
  assert.equal(isTransitionSkipKey('Enter'), true);
  assert.equal(isTransitionSkipKey('Escape'), true);
  assert.equal(isTransitionSkipKey('a'), false);
});

test('frontend nema hard-reload poziva (detaljnije u softRefreshUi.test.js, REQ-SW-619)', async () => {
  const { textContainsHardReload } = await import('../../../frontend/src/utils/softRefreshUi.js');
  const offenders = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(jsx?|tsx?)$/.test(entry.name) && textContainsHardReload(fs.readFileSync(full, 'utf8'))) {
        offenders.push(full);
      }
    }
  };
  walk(FRONTEND_SRC);
  assert.deepEqual(offenders, []);
});

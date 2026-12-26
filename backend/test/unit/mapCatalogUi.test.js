import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPreviewRequest,
  formatMapSize,
  formatPlayers,
  formatStateCount
} from '../../../frontend/src/utils/mapCatalogUi.js';
import { buildMainMenuItems, MENU_SCREENS } from '../../../frontend/src/utils/mainMenuUi.js';

// Katalog mapa u glavnom meniju (REQ-SW-578).
test('opisi plocica mape', () => {
  assert.match(formatMapSize(135000), /^Mala/);
  assert.match(formatMapSize(350000), /^Srednja/);
  assert.match(formatMapSize(600000), /^Velika/);
  assert.equal(formatPlayers({ min: 2, max: 5 }), '2–5 igrača');
  assert.equal(formatPlayers({ min: 1, max: 1 }), '1 igrač');
  assert.equal(formatStateCount({ stateCount: 5, territoryCount: 6 }), '5 država (6 teritorija)');
  assert.equal(formatStateCount({ stateCount: 3, territoryCount: 3 }), '3 država');
});

test('pregled koristi kljuceve rasporeda i boje kao kreiranje partije', () => {
  const template = {
    seed: 'abc',
    states: [
      { name: 'A', type: 'standard', territoryKm2: 1000, color: '#111111', anchor: { x: 0.2, y: 0.3 } },
      { name: 'K', type: 'confederation', territoryKm2: 0, color: '#222222', memberStates: [
        { name: 'K1', territoryKm2: 500, color: '#333333', anchor: { x: 0.7, y: 0.7 } },
        { name: 'K2', territoryKm2: 400 }
      ] }
    ]
  };
  const { request, colors } = buildPreviewRequest(template);
  assert.equal(request.mode, 'continent');
  assert.deepEqual(request.entries.map((entry) => entry.key), ['s0', 's1m0', 's1m1']);
  assert.deepEqual(request.anchors, { s0: { x: 0.2, y: 0.3 }, s1m0: { x: 0.7, y: 0.7 } });
  assert.deepEqual(colors, { s0: '#111111', s1m0: '#333333', s1m1: '#222222' });
  assert.equal(buildPreviewRequest(null), null);
});

test('glavni meni ima ekran Mape', () => {
  const maps = buildMainMenuItems(null).find((item) => item.key === 'maps');
  assert.equal(maps.screen, MENU_SCREENS.MAPS);
  assert.ok(!maps.disabled);
});

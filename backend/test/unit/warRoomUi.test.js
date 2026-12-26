import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveWarSideColor, toWarStatTiles } from '../../../frontend/src/utils/warRoomUi.js';
import { buildWarHubTabs } from '../../../frontend/src/utils/warHubUi.js';
import { PEACE_STEPS, formatPeaceStepLabel, resolvePeaceEscape } from '../../../frontend/src/utils/peaceWizardUi.js';

// Ratna soba i carobnjak mira (REQ-SW-590).

test('strana rata u boji: prvi aktivni ucesnik sa bojom, pa bilo koji, pa boja strane', () => {
  const participants = [
    { status: 'exited', stateColor: '#111111' },
    { status: 'active', stateColor: null },
    { status: 'active', stateColor: '#222222' }
  ];
  assert.equal(resolveWarSideColor(participants, 'A'), '#222222');
  assert.equal(resolveWarSideColor([{ status: 'exited', stateColor: '#111111' }], 'A'), '#111111');
  assert.equal(resolveWarSideColor([], 'A'), 'var(--ui-red)');
  assert.equal(resolveWarSideColor(null, 'B'), 'var(--ui-blue)');
});

test('pokazatelji ratova: tonovi rata -> StatTile', () => {
  const tiles = toWarStatTiles([
    { label: 'Aktivni', value: 2, tone: 'active' },
    { label: 'Bitke', value: 1, tone: 'attacker' },
    { label: 'A', value: 1, tone: 'side-a' },
    { label: 'B', value: 1, tone: 'side-b' },
    { label: 'X', value: 0, tone: 'nepoznato' }
  ]);
  assert.deepEqual(tiles.map((tile) => tile.tone), ['gold', 'red', 'red', 'blue', 'neutral']);
  assert.equal(tiles[0].key, 'Aktivni');
  assert.deepEqual(buildWarHubTabs([{ status: 'active' }, { status: 'active', openNegotiationCount: 1 }, { status: 'completed' }]).map((tab) => [tab.key, tab.badge]), [['active', 2], ['peace', 1], ['completed', 1]]);
});

test('carobnjak mira: Esc povlaci potvrdu, pa vraca korak, a zatvara tek na prvom koraku', () => {
  assert.equal(resolvePeaceEscape({ isConfirming: true, stepIndex: 4 }), 'cancel-confirm');
  assert.equal(resolvePeaceEscape({ isConfirming: false, stepIndex: 2 }), 'back');
  assert.equal(resolvePeaceEscape({ isConfirming: false, stepIndex: 0 }), 'close');
  assert.equal(PEACE_STEPS.length, 5);
  assert.equal(formatPeaceStepLabel(1), 'Korak 2 / 5');
});

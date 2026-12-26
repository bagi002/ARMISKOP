import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMultiplayerPayload, validateMultiplayerCreation } from '../../../frontend/src/utils/multiplayerCreationUi.js';

// REQ-SW-570: wizard salje mod i provjerava igrace po sposobnosti moda.
const PLAYERS = [{ name: 'Ana', color: '#111' }, { name: 'Boris', color: '#222' }];

test('wizard uvijek salje mod; igraci idu samo uz modove sa sjedistima', () => {
  assert.deepEqual(buildMultiplayerPayload('gm', PLAYERS), { mode: 'gm' });
  assert.deepEqual(buildMultiplayerPayload('gm_multiplayer', PLAYERS), {
    mode: 'gm_multiplayer',
    players: [{ name: 'Ana', color: '#111' }, { name: 'Boris', color: '#222' }]
  });
});

test('GM multiplayer trazi igraca za svaku drzavu, Multiplayer dozvoljava AI drzave', () => {
  const states = [{ name: 'A', playerIndex: 0 }, { name: 'B', playerIndex: 1 }, { name: 'C', playerIndex: null }];
  assert.equal(validateMultiplayerCreation('gm', [], states), '');
  assert.match(validateMultiplayerCreation('gm_multiplayer', PLAYERS, states), /"C" nije dodijeljena/);
  assert.equal(validateMultiplayerCreation('multiplayer', PLAYERS, states), '');
  assert.match(validateMultiplayerCreation('single_player', PLAYERS, states), /najviše 1 igrača/);
});

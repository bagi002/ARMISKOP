import assert from 'node:assert/strict';
import test from 'node:test';
import { countConfederationMembers, describeStateMeta } from '../../../frontend/src/utils/stateNameMetaUi.js';

const STATES = [
  { id: 1, name: 'SFR Jugoslavija', isConfederation: true, points: 900 },
  { id: 2, name: 'SR Srbija', confederationId: 1, confederationName: 'SFR Jugoslavija', points: 300, playerId: 7 },
  { id: 3, name: 'SR Hrvatska', confederationId: 1, confederationName: 'SFR Jugoslavija', points: 200 },
  { id: 4, name: 'Mađarska', points: 100 }
];

test('red ispod imena: konfederacija sa brojem članica, članica, tvoja država', () => {
  const counts = countConfederationMembers(STATES);
  assert.equal(counts.get('1'), 2);
  assert.equal(describeStateMeta(STATES[0], { memberCount: 2 }), 'Konfederacija · 2 članice');
  assert.equal(describeStateMeta(STATES[0], { memberCount: 6 }), 'Konfederacija · 6 članica');
  assert.equal(describeStateMeta(STATES[1], { isMine: true }), 'Članica: SFR Jugoslavija · Tvoja država');
  assert.equal(describeStateMeta(STATES[3], { owner: { name: 'Ivo' } }), 'Igrač Ivo');
  assert.equal(describeStateMeta(STATES[3], { isAi: true }), 'Vodi AI');
  assert.equal(describeStateMeta(STATES[3]), '');
});


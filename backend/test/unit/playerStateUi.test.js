import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOwnedStateLinks, ownedStatePath, resolveStateEyebrow } from '../../../frontend/src/utils/playerStateUi.js';
import { resolveActiveNavKey } from '../../../frontend/src/utils/gameShellUi.js';

// REQ-SW-613: "Moja drzava" je postojeca stranica drzave.
test('putanja moje drzave, prekidac mojih drzava i naslov bez rijeci dosije', () => {
  assert.equal(ownedStatePath(3, [{ id: 7, name: 'SFRJ' }, { id: 9, name: 'SR Srbija' }]), '/simulations/3/states/7');
  assert.equal(ownedStatePath(3, []), '/simulations/3/states');
  const links = buildOwnedStateLinks([{ id: 7, name: 'SFRJ' }, { id: 9, name: 'SR Srbija' }], '9', 3);
  assert.deepEqual(links.map((link) => [link.name, link.isCurrent, link.to]), [['SFRJ', false, '/simulations/3/states/7'], ['SR Srbija', true, '/simulations/3/states/9']]);
  assert.equal(resolveStateEyebrow({ isMine: true }), 'Moja država');
  assert.equal(resolveStateEyebrow({ isMine: false }), 'Država', 'ime partije je u HUD-u (REQ-SW-956)');
  assert.equal(resolveStateEyebrow({ isMine: false, memberViewer: true }), 'Pregled budžeta konfederacije');
  assert.equal(resolveActiveNavKey('/simulations/3/states/7'), 'states');
});

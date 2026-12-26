import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { describeCandidateShortage, listReshuffleBlockers } from '../../../frontend/src/utils/candidateSupplyUi.js';

// Issue #869 (REQ-SW-1385): vlada konfederacije bez slobodnih inženjera kaže stvarni razlog.
const { React, click, findButton, loadFrontendModule, mount } = await import('../helpers/frontendDomHarness.js');
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/components/government/${name}.jsx`, import.meta.url))).default;
const CandidatePicker = load('CandidatePicker');
const MinisterSection = load('MinisterSection');
const CabinetReshuffle = load('cabinet/CabinetReshuffle');
const h = React.createElement;

const minister = (id, stateId, stateName) => ({
  id, fullName: `Inženjer ${id}`, governmentPost: 'finance', governmentStateId: stateId, governmentStateName: stateName, level: 1, perkLevel: 1
});
const republics = Array.from({ length: 48 }, (_, index) => minister(index + 1, 10 + (index % 6), `Republika ${index % 6}`));
const premier = { post: 'premier', label: 'Premijer', isPremier: true, holder: null };
const defense = { post: 'defense', label: 'Ministarstvo odbrane', holder: null };
const record = {
  simulation: { id: 5 }, state: { id: 2 }, turnNumber: 27, posts: [premier, defense], rawPosts: [], candidates: republics,
  reshuffle: { minimum: 2, nextTurn: null, candidates: [] }
};
const idle = { active: false, entries: [], start() {} };

test('razlog navodi gdje inženjeri rade, a ne da ih nema', () => {
  assert.equal(describeCandidateShortage(record, defense).reason, '48 inženjera već radi u vladama republika.');
  assert.equal(describeCandidateShortage(record, defense).peopleTo, '/simulations/5/states/2?tab=people');
  assert.equal(describeCandidateShortage({ ...record, candidates: [minister(1, 10, 'Srbija')] }, defense).reason, '1 inženjer već radi u vladi države Srbija.');
  assert.equal(describeCandidateShortage({ ...record, candidates: [minister(1, 2), minister(2, 2)] }, defense).reason, '2 inženjera već rade u ovoj vladi.');
  assert.equal(describeCandidateShortage({ ...record, candidates: [minister(1, 2)] }, premier), null, 'svoj ministar može postati premijer');
  assert.match(describeCandidateShortage({ ...record, candidates: [] }, defense).reason, /nema slobodnih inženjera/);
  assert.equal(describeCandidateShortage({ ...record, candidates: [{ id: 1 }] }, defense), null);
});

test('izbor kandidata piše razlog i vodi na Narod', async () => {
  const view = await mount(h(CandidatePicker, { record, post: defense, busy: false, onPick() {}, onBack() {} }));
  assert.match(view.container.textContent, /48 inženjera već radi u vladama republika/);
  assert.doesNotMatch(view.container.textContent, /Nema kandidata/);
  assert.match(view.container.textContent, /Otvori Narod/);
  await view.unmount();
  const drafted = await mount(h(CandidatePicker, { record: { ...record, candidates: [], candidatesTaken: 2 }, post: defense, busy: false, onPick() {}, onBack() {} }));
  assert.match(drafted.container.textContent, /već izabrani za druga mjesta/);
  await drafted.unmount();
});

test('„Imenuj“ je zaključano sa razlogom samo kada nema nijednog kandidata', async () => {
  let opened = 0;
  const show = (shortage) => mount(h(MinisterSection, { simulationId: 5, post: defense, canEdit: true, busy: false, shortage, onAppoint: () => { opened += 1; }, onDismiss() {} }));
  const locked = await show(describeCandidateShortage(record, defense));
  assert.ok(findButton(locked.container, 'Imenuj').hasAttribute('disabled'));
  assert.match(locked.container.textContent, /48 inženjera/);
  await locked.unmount();
  const free = await show(null);
  await click(findButton(free.container, 'Imenuj'));
  assert.equal(opened, 1);
  await free.unmount();
});

test('rekonstrukcija bez uslova navodi sve što nedostaje', async () => {
  assert.equal(listReshuffleBlockers(record).length, 3);
  const view = await mount(h(CabinetReshuffle, { record, government: { busy: false }, reshuffle: idle }));
  assert.ok(findButton(view.container, 'Rekonstruiši vladu').hasAttribute('disabled'));
  assert.match(view.container.textContent, /nema premijera/);
  assert.match(view.container.textContent, /popunjeno je 0/);
  assert.match(view.container.textContent, /slobodno je 0/);
  await view.unmount();
  const ready = {
    ...record, posts: [{ ...premier, holder: { id: 1 } }, { ...defense, holder: { id: 2 } }, { post: 'finance', holder: { id: 3 } }],
    reshuffle: { minimum: 2, nextTurn: 27, candidates: [{ id: 4 }, { id: 5 }] }
  };
  assert.deepEqual(listReshuffleBlockers(ready), []);
  assert.deepEqual(listReshuffleBlockers({ ...ready, reshuffle: { ...ready.reshuffle, nextTurn: 30 } }), ['Sljedeća rekonstrukcija je dostupna od poteza 30.']);
});

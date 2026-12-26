import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { isEndTurnEvent } from '../../../frontend/src/utils/gameShellUi.js';
import { React, loadFrontendModule } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1184 (Issue #557): taster koji je obradila fokusirana kontrola ne završava potez.
const SRC = new URL('../../../frontend/src/', import.meta.url);
const load = (name) => loadFrontendModule(fileURLToPath(new URL(name, SRC))).default;

function node(tagName, role = null) {
  return { tagName, getAttribute: (name) => (name === 'role' ? role : null), closest: () => null };
}

function keyEvent(key, target, extra = {}) {
  return { key, target, currentTarget: target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
}

// Stvarno dugme u simulisanom React okruženju: useEffect odmah registruje slušaoca na globalThis.
function mountEndTurnShortcut() {
  const internals = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  const previous = internals.ReactCurrentDispatcher.current;
  const context = { player: { id: 1 }, ownedStates: [{ id: 5 }], status: { players: [{ id: 1 }] }, simulationId: 1, setStatus() {} };
  const listeners = [];
  const original = { add: globalThis.addEventListener, document: globalThis.document, fetch: globalThis.fetch };
  let requests = 0;
  globalThis.addEventListener = (type, listener) => { if (type === 'keydown') listeners.push(listener); };
  globalThis.document = { querySelector: () => null };
  globalThis.fetch = async () => { requests += 1; return { ok: true, status: 200, json: async () => ({ status: context.status }) }; };
  internals.ReactCurrentDispatcher.current = {
    useContext: () => context, useState: (value) => [value, () => {}], useRef: (current) => ({ current }),
    useEffect: (effect) => { effect(); }, useSyncExternalStore: (subscribe, read) => read(),
    useCallback: (callback) => callback, useMemo: (read) => read()
  };
  try {
    load('components/shell/EndTurnButton.jsx')();
  } finally {
    internals.ReactCurrentDispatcher.current = previous;
    globalThis.addEventListener = original.add;
  }
  return {
    press: (event) => listeners.forEach((listener) => listener(event)),
    requests: () => requests,
    restore() { globalThis.document = original.document; globalThis.fetch = original.fetch; }
  };
}

test('Enter i razmak na redu tabele biraju red i ne šalju potez, a prazna površina ga šalje', () => {
  const shortcut = mountEndTurnShortcut();
  try {
    const selected = [];
    const onKeyDown = loadFrontendModule(fileURLToPath(new URL('components/ui/DataTableRow.jsx', SRC))).createRowKeyHandler({ id: 3 }, (item) => selected.push(item.id));
    for (const key of ['Enter', ' ']) {
      const event = keyEvent(key, node('TR'));
      onKeyDown(event);
      shortcut.press(event);
    }
    assert.deepEqual(selected, [3, 3]);
    assert.equal(shortcut.requests(), 0, 'red tabele ne smije poslati spremnost');
    shortcut.press(keyEvent('Enter', node('MAIN')));
    assert.equal(shortcut.requests(), 1, 'namjerna prečica i dalje radi');
  } finally {
    shortcut.restore();
  }
});

test('prečica poteza: kontrole po oznaci ili ulozi i polja je isključuju, prazna površina ne', () => {
  for (const target of [node('BODY'), node('MAIN'), node('DIV'), node('DIV', 'tabpanel')]) {
    assert.equal(isEndTurnEvent(keyEvent('Enter', target)), true, target.tagName);
    assert.equal(isEndTurnEvent(keyEvent(' ', target)), true, target.tagName);
  }
  // Grad na mapi je <g role="button"> i sam ne poziva preventDefault.
  for (const target of [node('g', 'button'), node('ARTICLE', 'link'), node('BUTTON'), node('A'), node('INPUT'), node('TEXTAREA'), node('SELECT')]) {
    assert.equal(isEndTurnEvent(keyEvent('Enter', target)), false, target.tagName);
  }
  const main = node('MAIN');
  assert.equal(isEndTurnEvent(keyEvent('Enter', main, { defaultPrevented: true })), false);
  assert.equal(isEndTurnEvent(keyEvent('Enter', main, { repeat: true })), false);
  assert.equal(isEndTurnEvent(keyEvent('Enter', main, { ctrlKey: true })), false);
  assert.equal(isEndTurnEvent(keyEvent('Enter', main), { hasOpenDialog: true }), false);
  assert.equal(isEndTurnEvent(keyEvent(' ', main), { allowSpace: false }), false);
});

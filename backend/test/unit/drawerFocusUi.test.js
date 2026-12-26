import assert from 'node:assert/strict';
import test from 'node:test';
import { bindDrawerFocus, GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR } from '../../../frontend/src/utils/drawerFocusUi.js';

function fixture() {
  const handlers = new Set();
  const drawers = [];
  const page = {
    activeElement: null,
    modal: null,
    querySelector: (selector) => selector === MODAL_DIALOG_SELECTOR ? page.modal : null,
    querySelectorAll: (selector) => selector === GAME_DRAWER_SELECTOR ? drawers : [],
    addEventListener: (type, listener) => handlers.add(listener),
    removeEventListener: (type, listener) => handlers.delete(listener)
  };
  const element = () => ({
    isConnected: true,
    focus() { page.activeElement = this; }
  });
  page.body = element();
  const opener = element();
  const onPage = element();
  opener.focus();

  function drawer() {
    const closeButton = element();
    const panel = {
      ...element(),
      querySelector: () => closeButton,
      contains: (target) => target === panel || target === closeButton
    };
    drawers.push(panel);
    return { panel, closeButton };
  }

  function keyDown(key) {
    const event = {
      key,
      defaultPrevented: false,
      propagated: true,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.propagated = false; }
    };
    handlers.forEach((listener) => listener(event));
    return event;
  }

  return { page, opener, onPage, drawer, keyDown };
}

test('fioka dobija fokus, a Escape izvan fioke zatvara samo fioku i ostavlja fokus na stranici', () => {
  const { page, onPage, drawer, keyDown } = fixture();
  const { panel, closeButton } = drawer();
  let closed = 0;
  const cleanup = bindDrawerFocus(page, panel, () => { closed += 1; });
  assert.equal(page.activeElement, closeButton);
  assert.equal(keyDown('Tab').defaultPrevented, false);
  onPage.focus();
  assert.equal(keyDown('Escape').propagated, false);
  assert.equal(closed, 1);
  cleanup();
  assert.equal(page.activeElement, onPage);
  assert.equal(keyDown('Escape').propagated, true);
});

test('Escape daje prednost modalu i najvišoj fioci, a fokus se vraća okidaču', () => {
  const { page, opener, drawer, keyDown } = fixture();
  const first = drawer();
  const closed = [];
  const closeFirst = bindDrawerFocus(page, first.panel, () => closed.push('prva'));
  const second = drawer();
  page.modal = {};
  const closeSecond = bindDrawerFocus(page, second.panel, () => closed.push('druga'));
  assert.equal(page.activeElement, first.closeButton);
  assert.equal(keyDown('Escape').propagated, true);
  assert.deepEqual(closed, []);

  page.modal = null;
  second.closeButton.focus();
  assert.equal(keyDown('Escape').propagated, false);
  assert.deepEqual(closed, ['druga']);
  closeSecond();
  assert.equal(page.activeElement, first.closeButton);
  closeFirst();
  assert.equal(page.activeElement, opener);
});

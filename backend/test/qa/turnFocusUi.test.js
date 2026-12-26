import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { bindTurnFocus, blockRepeatedTurnKey } from '../../../frontend/src/utils/turnFocusUi.js';
import { resolveTransitionKey } from '../../../frontend/src/utils/turnTransitionUi.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1190 (Issue #563): fokus i nastavak na ekranu obrade i prelaznom ekranu poteza.
const SRC = new URL('../../../frontend/src/', import.meta.url);
const load = (name) => loadFrontendModule(fileURLToPath(new URL(name, SRC)));

function fixture() {
  const listeners = new Set();
  const dialogs = [];
  const page = {
    activeElement: null,
    querySelectorAll: () => dialogs,
    getElementById: (id) => (id === 'gs-content' ? page.content : null),
    addEventListener: (type, listener) => listeners.add(listener),
    removeEventListener: (type, listener) => listeners.delete(listener)
  };
  const element = (owner = null) => ({
    isConnected: true, disabled: false,
    closest: () => owner,
    focus() {
      if (this.disabled || !this.isConnected) return;
      page.activeElement = this;
      [...listeners].forEach((listener) => listener({ target: this }));
    }
  });
  page.body = element();
  page.content = element();
  const dialog = ({ withButton = true } = {}) => {
    const panel = element();
    panel.closest = () => panel;
    const button = withButton ? element(panel) : null;
    panel.querySelector = () => button;
    panel.contains = (target) => target === panel || (button !== null && target === button);
    dialogs.push(panel);
    return { panel, button, remove() {
      dialogs.splice(dialogs.indexOf(panel), 1);
      panel.isConnected = false;
      if (panel.contains(page.activeElement)) page.activeElement = page.body;
    } };
  };
  return { page, element, dialog };
}

test('prelazni ekran daje fokus dugmetu Nastavi i vraća ga otvaraču', () => {
  const { page, element, dialog } = fixture();
  const opener = element();
  opener.focus();
  const { panel, button, remove } = dialog();
  const release = bindTurnFocus(page, panel);
  assert.equal(page.activeElement, button);
  remove();
  release();
  assert.equal(page.activeElement, opener);
});

test('kada zamjena sadržaja ukloni ili isključi otvarač, fokus ide na sadržaj partije', () => {
  for (const loseOpener of [(opener) => { opener.isConnected = false; }, (opener) => { opener.disabled = true; }]) {
    const { page, element, dialog } = fixture();
    const opener = element();
    opener.focus();
    const { panel, remove } = dialog({ withButton: false });
    const release = bindTurnFocus(page, panel);
    assert.equal(page.activeElement, panel, 'ekran obrade sam prima fokus');
    loseOpener(opener);
    remove();
    release();
    assert.equal(page.activeElement, page.content);
  }
});

test('dosije otvoren ispod prelaza dobija fokus poslije njega, a već otvoren drugi prozor ga ne gubi', () => {
  const { page, element, dialog } = fixture();
  const { panel, button, remove } = dialog();
  const release = bindTurnFocus(page, panel);
  const dossier = element();
  dossier.focus();
  assert.equal(page.activeElement, button, 'fokus ne smije ostati ispod prelaznog ekrana');
  remove();
  release();
  assert.equal(page.activeElement, dossier);

  const second = dialog();
  const releaseSecond = bindTurnFocus(page, second.panel);
  second.remove();
  const chronicle = element();
  page.activeElement = chronicle;
  releaseSecond();
  assert.equal(page.activeElement, chronicle);
});

test('tasteri prelaza: nastavak, zadržavanje sažetka i zadržan taster', () => {
  for (const key of ['Enter', ' ', 'Escape']) {
    assert.equal(resolveTransitionKey({ key }), 'dismiss');
    assert.equal(resolveTransitionKey({ key, repeat: true }), 'ignore');
  }
  assert.equal(resolveTransitionKey({ key: 'Tab' }), 'hold');
  assert.equal(resolveTransitionKey({ key: 'ArrowDown' }), 'scroll');
  assert.equal(resolveTransitionKey({ key: 'm' }), 'scroll', 'prečica ljuske ne smije proći');
  assert.equal(resolveTransitionKey({ key: 'F5' }), null);
  assert.equal(resolveTransitionKey({ key: 'r', ctrlKey: true }), null);
});

test('zadržan Enter ne aktivira dugme poteza koje je dobilo fokus nazad', () => {
  const press = (extra, inTurnButton = true) => {
    const event = { key: 'Enter', repeat: true, prevented: false, target: { closest: () => (inTurnButton ? {} : null) }, preventDefault() { this.prevented = true; }, ...extra };
    blockRepeatedTurnKey(event);
    return event.prevented;
  };
  assert.equal(press({}), true);
  assert.equal(press({ repeat: false }), false, 'nov pritisak i dalje završava potez');
  assert.equal(press({}, false), false, 'polja u prozoru bitaka se ne diraju');
  const slot = load('components/shell/TurnSlot.jsx').default({ children: 'x' });
  assert.equal(typeof slot.props.onKeyDown, 'function');
});

test('ekrani imaju naziv i opis, vidljivo dugme Nastavi i samo jednu najavu obrade', () => {
  const transition = { title: 'POTEZ 13', subtitle: 'April 1967', changes: [{ label: 'Vojnici', value: '+20', tone: 'green' }] };
  const html = renderInRouter(React.createElement(load('components/shell/TurnTransition.jsx').default, { transition, onDismiss() {} }));
  const processing = renderInRouter(React.createElement(load('components/shell/TurnProcessingOverlay.jsx').TurnProcessingScreen));
  assert.match(html, /<button[^>]*data-autofocus=""[^>]*>Nastavi/);
  for (const markup of [html, processing]) {
    assert.match(markup, /role="dialog"[^>]*tabindex="-1"|tabindex="-1"[^>]*role="dialog"/i);
    for (const attribute of ['aria-labelledby', 'aria-describedby']) {
      const id = new RegExp(`${attribute}="([^"]+)"`).exec(markup)?.[1];
      assert.ok(id && markup.includes(` id="${id}"`), `${attribute} mora pokazati na postojeći element`);
    }
    assert.doesNotMatch(markup, /role="status"|aria-live/);
  }
});

test('obrada prikazuje stvarni prelaz i označava samo potvrđenu fazu', () => {
  const Screen = load('components/shell/TurnProcessingOverlay.jsx').TurnProcessingScreen;
  const show = (phase) => renderInRouter(React.createElement(Screen, { turnNumber: 64, phase }));
  const pending = show(null);
  assert.match(pending, /Tekući potez<\/dt><dd>64/);
  assert.match(pending, /Sljedeći potez<\/dt><dd>65/);
  assert.match(pending, /class="gs-turn-sky" aria-hidden="true"/);
  assert.doesNotMatch(pending, /aria-current|role="progressbar"/);
  const decisions = show('decisions');
  assert.equal((decisions.match(/aria-current="step"/g) ?? []).length, 1);
  assert.match(decisions, /Na redu su odluke vlada/);
  assert.match(decisions, /data-complete="true"[^>]*><span[^>]*>✓/);
  assert.doesNotMatch(decisions, /%|aria-valuenow/);
});

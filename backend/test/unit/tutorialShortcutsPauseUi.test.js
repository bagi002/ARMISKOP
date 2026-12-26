import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import {
  SHORTCUT_STORAGE_KEY,
  applyShortcutMode,
  formatShortcut,
  getShortcutMode,
  installShortcutPreference,
  nextShortcutMode,
  normalizeShortcutMode,
  resolveCharacterShortcut,
  subscribeShortcutMode
} from '../../../frontend/src/utils/shortcutPreference.js';
import { isEditableTarget, isTypingEvent } from '../../../frontend/src/utils/keyboardTargetUi.js';
import { isEndTurnKey } from '../../../frontend/src/utils/gameShellUi.js';
import { EMPTY_FEEDBACK } from '../../../frontend/src/utils/feedbackUi.js';
import { placeCard, sameRect } from '../../../frontend/src/tutorial/spotlightLayout.js';
import { describeMapKey, describeNavShortcuts, resolveStepBody } from '../../../frontend/src/tutorial/tutorialCopy.js';
import { resolveTutorialSteps } from '../../../frontend/src/tutorial/tutorialSteps.js';
import { TOUR } from '../../../frontend/src/tutorial/tutorialTargets.js';

describe('shortcutPreference (REQ-SW-1091)', () => {
  beforeEach(() => {
    const store = new Map();
    globalThis.localStorage = {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, String(value))
    };
    applyShortcutMode('single');
  });

  it('normalizuje i kruži režime prečica (single -> shift -> off -> single)', () => {
    assert.equal(normalizeShortcutMode('shift'), 'shift');
    assert.equal(normalizeShortcutMode('nepoznato'), 'single');
    assert.equal(nextShortcutMode('single'), 'shift');
    assert.equal(nextShortcutMode('shift'), 'off');
    assert.equal(nextShortcutMode('off'), 'single');
  });

  it('pamti izbor u localStorage i obavještava slušaoce', () => {
    const seen = [];
    const unsub = subscribeShortcutMode((mode) => seen.push(mode));
    applyShortcutMode('shift');
    assert.equal(getShortcutMode(), 'shift');
    assert.equal(globalThis.localStorage.getItem(SHORTCUT_STORAGE_KEY), 'shift');
    assert.deepEqual(seen, ['shift']);
    unsub();

    globalThis.localStorage.setItem(SHORTCUT_STORAGE_KEY, 'off');
    installShortcutPreference();
    assert.equal(getShortcutMode(), 'off');
  });

  it('tumači jednokarakterne prečice po režimu i čita Shift iz event.code', () => {
    assert.equal(resolveCharacterShortcut({ key: '2' }, 'single'), '2');
    assert.equal(resolveCharacterShortcut({ key: 'M' }, 'single'), 'm');
    assert.equal(resolveCharacterShortcut({ key: '[' }, 'single'), '[');

    assert.equal(resolveCharacterShortcut({ key: '2', code: 'Digit2', shiftKey: false }, 'shift'), null);
    assert.equal(resolveCharacterShortcut({ key: '@', code: 'Digit2', shiftKey: true }, 'shift'), '2');
    assert.equal(resolveCharacterShortcut({ key: 'M', code: 'KeyM', shiftKey: true }, 'shift'), 'm');
    assert.equal(resolveCharacterShortcut({ key: '{', code: 'BracketLeft', shiftKey: true }, 'shift'), '[');

    assert.equal(resolveCharacterShortcut({ key: '2', code: 'Digit2', shiftKey: true }, 'off'), null);
  });

  it('formatira oznake prečica za navigaciju po režimu', () => {
    assert.deepEqual(formatShortcut('3', 'single'), { short: '3', full: '3' });
    assert.deepEqual(formatShortcut('m', 'shift'), { short: '⇧M', full: 'Shift+M' });
    assert.equal(formatShortcut('3', 'off'), null);
  });
});

describe('keyboardTargetUi i isEndTurnKey (REQ-SW-1091)', () => {
  it('prepoznaje unos u polja, tekstualne uloge, contenteditable i IME', () => {
    assert.equal(isEditableTarget({ tagName: 'INPUT' }), true);
    assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: true }), true);
    assert.equal(isEditableTarget({ tagName: 'DIV', getAttribute: () => 'combobox' }), true);
    assert.equal(isEditableTarget({ tagName: 'DIV', closest: () => ({}) }), true);
    assert.equal(isEditableTarget({ tagName: 'BUTTON', getAttribute: () => null, closest: () => null }), false);
    assert.equal(isTypingEvent({ isComposing: true, target: { tagName: 'DIV' } }), true);
    assert.equal(isTypingEvent({ keyCode: 229, target: { tagName: 'DIV' } }), true);
  });

  it('razmak završava potez samo kad je allowSpace uključen, dok Enter ostaje aktivan', () => {
    assert.equal(isEndTurnKey({ key: ' ', targetTag: 'DIV', allowSpace: true }), true);
    assert.equal(isEndTurnKey({ key: ' ', targetTag: 'DIV', allowSpace: false }), false);
    assert.equal(isEndTurnKey({ key: 'Enter', targetTag: 'DIV', allowSpace: false }), true);
  });
});

describe('tutorijal koraci, tekst i spotlight raspored (REQ-SW-1090, REQ-SW-1092)', () => {
  it('uključuje nove ciljeve za HUD državu, alate mape i opcionu legendu', () => {
    const play = resolveTutorialSteps('play');
    const full = resolveTutorialSteps('full');
    assert.ok(play.some((s) => s.id === 'hud-state' && s.target === TOUR.hudState));
    assert.ok(!full.some((s) => s.id === 'hud-state'));
    assert.ok(play.some((s) => s.id === 'map-tools' && s.target === TOUR.mapTools));
    const legend = play.find((s) => s.id === 'map-legend');
    assert.ok(legend && legend.target === TOUR.mapLegend && legend.optional === true);
    assert.ok(full.some((s) => s.id === 'rail-gm'));
    assert.ok(full.some((s) => s.id === 'hq-hero-gm'));
  });

  it('prilagođava tekst koraka aktivnom režimu prečica', () => {
    assert.match(describeNavShortcuts('single'), /1–9/);
    assert.match(describeNavShortcuts('shift'), /Shift\+1–9/);
    assert.match(describeNavShortcuts('off'), /isključene/);
    assert.equal(describeMapKey('off'), '');
    assert.equal(describeMapKey('shift'), ' ili Shift+M');

    const railStep = resolveTutorialSteps('play').find((s) => s.id === 'rail');
    assert.match(resolveStepBody(railStep, { shortcutMode: 'off' }), /isključene/);
  });

  it('drži spotlight karticu unutar ekrana i poredi pravougaonike', () => {
    const pos = placeCard(
      { top: 10, left: 10, width: 100, height: 40 },
      'left',
      { width: 360, height: 200 },
      { width: 800, height: 600 }
    );
    assert.ok(pos.left >= 16 && pos.top >= 16);
    assert.equal(sameRect({ top: 10.2, left: 5, width: 20, height: 30 }, { top: 10.4, left: 5, width: 20, height: 30 }), true);
    assert.equal(sameRect({ top: 10, left: 5, width: 20, height: 30 }, { top: 12, left: 5, width: 20, height: 30 }), false);
  });

  it('izvozi prazan nacrt prijave za meni pauze', () => {
    assert.deepEqual(EMPTY_FEEDBACK, { type: 'bug', priority: 'Medium', title: '', problem: '', solution: '' });
  });
});

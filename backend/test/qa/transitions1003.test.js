import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1415 (Issue #1003): prelaz je samo slika. Izgled se mjeri u pregledaču; ovdje se čuva da ništa ne čeka na njega.
const file = (path) => new URL(`../../../frontend/src/${path}`, import.meta.url);
const load = (path) => loadFrontendModule(fileURLToPath(file(path)));
const h = React.createElement;

// Element kojem se može pustiti pokret; bilježi pokrete umjesto da ih crta.
function movable(rect = {}, extra = {}) {
  const moves = [];
  return { moves, isConnected: true, parentElement: null, getBoundingClientRect: () => ({ left: 0, right: 100, width: 100, bottom: 40, ...rect }),
    animate: (keyframes, options) => { moves.push({ keyframes, options }); return { finished: Promise.resolve() }; }, ...extra };
}
function media(t, reduced) {
  const saved = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: reduced });
  t.after(() => { globalThis.matchMedia = saved; });
}

test('trajanja u JavaScriptu su ista kao tokeni', () => {
  const { MOTION } = load('utils/motion.js');
  const tokens = readFileSync(file('styles/ks-tokens.css'), 'utf8');
  const token = (name) => new RegExp(`--ks-prelaz-${name}: ([^;]+);`).exec(tokens)[1];
  assert.deepEqual([`${MOTION.card}ms`, `${MOTION.panel}ms`, `${MOTION.exit}ms`, MOTION.easing], [token('kartica'), token('panel'), token('izlaz'), token('kriva')]);
});

test('linija kreće sa mjesta prethodne kartice; drugi red i smanjeno kretanje je ne pokreću', (t) => {
  media(t, false);
  const { slideLine } = load('utils/motion.js');
  const active = movable({ left: 200, width: 50 });
  slideLine(movable({ left: 80, width: 100 }), active);
  assert.equal(active.moves[0].keyframes[0].transform, 'translateX(-120px) scaleX(2)');
  assert.equal(active.moves[0].options.pseudoElement, '::after');
  const lower = movable({ bottom: 90 });
  slideLine(movable(), lower);
  slideLine(movable({}, { isConnected: false }), lower);
  slideLine(null, lower);
  assert.equal(lower.moves.length, 0);
  media(t, true);
  slideLine(movable({ left: 80 }), active);
  assert.equal(active.moves.length, 1);
});

test('sadržaj ulazi iz smjera kartice, bez pomaka kad bi otvorio klizač', (t) => {
  media(t, false);
  const style = globalThis.getComputedStyle;
  globalThis.getComputedStyle = () => ({ overflowX: 'auto' });
  t.after(() => { globalThis.getComputedStyle = style; });
  const { enterPanel } = load('utils/motion.js');
  const free = movable({}, { parentElement: movable({ right: 140 }) });
  enterPanel(free, 1);
  enterPanel(free, -1);
  assert.deepEqual(free.moves.map(({ keyframes }) => keyframes[0].transform), ['translateX(12px)', 'translateX(-12px)']);
  const tight = movable({}, { parentElement: movable({ right: 100 }) });
  enterPanel(tight, 1);
  assert.equal(tight.moves[0].keyframes[0].transform, undefined);
});

test('zatvoren dijalog je odmah zatvoren i kad pokret nije dostupan', async (t) => {
  const { GameModal } = load('components/ui/index.js');
  let setOpen;
  function Host() {
    const [isOpen, set] = React.useState(true);
    setOpen = set;
    return h(GameModal, { isOpen, title: 'Proba', onClose() {} }, 'sadržaj');
  }
  const view = await mount(h(Host));
  t.after(() => view.unmount());
  assert.equal(document.querySelectorAll('.ui-modal').length, 1);
  await React.act(async () => setOpen(false));
  assert.equal(document.querySelectorAll('.ui-modal').length, 0);
});

test('slika izlaska gubi sve oznake po kojima se traži otvoren prozor', () => {
  const source = readFileSync(file('utils/exitMotion.js'), 'utf8');
  for (const name of ['id', 'role', 'aria-modal', 'data-game-drawer', 'data-turn-dialog']) assert.ok(source.includes(`'${name}'`), name);
  assert.match(source, /SKIPPED = '\.chronicle-modal, \.turn-report'/);
  const css = readFileSync(file('styles/ui-kit-overlay.css'), 'utf8');
  assert.match(css, /\[data-exit\][^{]*\{[^}]*pointer-events: none/);
});

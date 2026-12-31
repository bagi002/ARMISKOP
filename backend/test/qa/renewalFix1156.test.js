import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1518 (Issue #1156): iz izbora „Za obnovu“ izdvaja se samo ono što se može modernizovati ili samo zamijeniti.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const useNodeWear = load('hooks/useNodeWear.js').default;
const RenewalFilter = load('components/army/weapons/RenewalFilter.jsx').default;
const h = React.createElement;

const stack = (id, category, conditionPercent, modernizationLevel) => ({ id, name: `Tip ${id}`, category, quantity: 10, conditionPercent, unitPoints: 100, modernizationLevel });
const stacks = [stack(1, 'tanks', 40, 0), stack(2, 'tanks', 40, 3), stack(3, 'tanks', 95, 0), stack(4, 'pvo', 30, 1)];
const market = {};

async function open(t, filter, fix) {
  const calls = [];
  let result;
  function Probe() {
    result = useNodeWear(stacks, market, filter, fix);
    return h(RenewalFilter, { renewal: result, stacks, onWornChange: (...args) => calls.push(args) });
  }
  const view = await mount(h(Probe));
  t.after(() => view.unmount());
  return { calls, ids: [...result.ids], buttons: [...view.container.querySelectorAll('button')] };
}

test('uži izbor dijeli opremu za obnovu na modernizaciju i zamjenu', async (t) => {
  assert.deepEqual((await open(t, '1', null)).ids, [1, 2, 4]);
  assert.deepEqual((await open(t, '1', 'upgrade')).ids, [1, 4]);
  assert.deepEqual((await open(t, '1', 'replace')).ids, [2]);
  assert.deepEqual((await open(t, 'tanks', 'upgrade')).ids, [1]);
  assert.deepEqual((await open(t, '1', 'nepoznato')).ids, [1, 2, 4]);
});

test('dugmad užeg izbora postoje samo uz „Za obnovu“ i čuvaju kategoriju', async (t) => {
  assert.deepEqual((await open(t, null, 'upgrade')).buttons.map(({ textContent }) => textContent), ['Za obnovu (3)']);
  const tanks = await open(t, 'tanks', null);
  assert.deepEqual(tanks.buttons.map(({ textContent }) => textContent), ['Za obnovu: Tenkovi (2)', 'Za modernizaciju (1)', 'Za zamjenu (1)']);
  await click(tanks.buttons[1]);
  assert.deepEqual(tanks.calls, [['tanks', 'upgrade']]);
  const active = await open(t, '1', 'upgrade');
  assert.deepEqual(active.buttons.map((button) => button.getAttribute('aria-pressed')), ['true', 'true', 'false']);
  await click(active.buttons[1]);
  assert.deepEqual(active.calls, [[true, null]], 'drugi klik vraća sve za obnovu');
});

test('kad nema opreme za zamjenu, to dugme je isključeno', async (t) => {
  const { buttons } = await open(t, 'pvo', null);
  assert.deepEqual(buttons.map((button) => button.hasAttribute('disabled')), [false, false, true]);
});

import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1319: panel izbora republike poslije mirnog raspuštanja šalje izabranu republiku ili "Ostajem" (null).
const Panel = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/state/DissolutionChoicePanel.jsx', import.meta.url))).default;
const CHOICE = {
  available: true, confederationName: 'FNR Jugoslavija', currentStateIds: [4], expiresTurn: 9,
  options: [{ stateId: 2, name: 'NR Hrvatska' }, { stateId: 3, name: 'NR Slovenija' }]
};

async function openPanel(t, choice = CHOICE) {
  const requests = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    requests.push({ url: String(url), method: options.method, body: JSON.parse(options.body ?? 'null') });
    const body = JSON.parse(options.body ?? '{}');
    return new Response(JSON.stringify({ data: { stateId: body.stateId ?? 4, dissolutionChoice: { available: false } } }), {
      status: 200, headers: { 'Content-Type': 'application/json' }
    });
  };
  const done = [];
  const view = await mount(React.createElement(Panel, { simulationId: '7', choice, onDone: (result) => done.push(result) }));
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = original;
  });
  return { view, requests, done };
}

test('panel nudi bivše republike i šalje prvu izabranu; poslije izbora nestaje', async (t) => {
  const { view, requests, done } = await openPanel(t);
  assert.match(view.container.textContent, /FNR Jugoslavija je mirno raspuštena/);
  assert.match(view.container.textContent, /Do poteza 9/);
  assert.deepEqual(view.container.querySelectorAll('option').map((option) => option.textContent), ['NR Hrvatska', 'NR Slovenija']);
  await click(findButton(view.container, 'Preuzmi republiku'));
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /\/simulations\/7\/multiplayer\/dissolution-choice$/);
  assert.deepEqual([requests[0].method, requests[0].body], ['POST', { stateId: 2 }]);
  assert.equal(done[0].stateId, 2);
  assertSameNode(view.container.querySelector('.dissolution-choice'), null, 'panel poslije izbora');
});

test('„Ostajem“ šalje null i zatvara izbor; bez ponude panel se ne prikazuje', async (t) => {
  const { view, requests } = await openPanel(t);
  await click(findButton(view.container, 'Ostajem'));
  assert.deepEqual(requests[0].body, { stateId: null });
  assertSameNode(view.container.querySelector('.dissolution-choice'), null, 'panel poslije izbora');

  const empty = await openPanel(t, { ...CHOICE, available: false });
  assertSameNode(empty.view.container.querySelector('.dissolution-choice'), null, 'panel bez ponude');
});

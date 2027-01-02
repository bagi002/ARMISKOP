import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

const Actions = loadFrontendModule(fileURLToPath(new URL(
  '../../../frontend/src/components/confederation/IndependenceActions.jsx', import.meta.url
))).default;
const endpoint = '/simulations/1/states/3/independence-preview';

const preview = {
  stateId: 3, stateName: 'Hrvatska', confederationName: 'SFRJ',
  branches: [{ key: 'industry', label: 'Industrija', open: true, level: 5, researchers: 2, neededResearchers: 7 }],
  centers: { keep: [], lose: [{ name: 'Naučni centar – Beograd', cityName: 'Beograd', level: 3 }] },
  companies: { keep: [{ name: 'Biro Zagreb', cityName: 'Zagreb', level: 2 }], lose: [] },
  engineers: { returning: 4, leaving: 6 }
};

test('prije potvrde nezavisnosti igrač vidi šta nosi i šta gubi, a Odustani ništa ne mijenja', async (t) => {
  const fetch = globalThis.fetch;
  const respond = holdFetch();
  const view = await mount(React.createElement(Actions, {
    simulationId: 1, state: { id: 3, confederation: { name: 'SFRJ' } }, canManage: true
  }), { path: '/simulations/1/states/3' });
  t.after(async () => { await view.unmount(); globalThis.fetch = fetch; });

  await click(findButton(view.container, 'Proglasi nezavisnost'));
  await respond('GET', endpoint, { data: preview });
  const dialog = globalThis.document.body.querySelector('[role="dialog"]');
  const text = dialog.textContent;
  assert.match(text, /Industrija/);
  assert.match(text, /Razvojne kompanije u njenim gradovima: 1 – Biro Zagreb \(Zagreb, nivo 2\)/);
  assert.match(text, /Naučni centri koji ostaju u konfederaciji SFRJ: 1/);
  assert.match(text, /vraćaju u nju: 4/);
  assert.match(text, /odlaze svojim kućama: 6/);
  assert.ok(findButton(dialog, 'Potvrdi nezavisnost'));

  await press('Escape');
  assert.ok(!globalThis.document.body.querySelector('[role="dialog"]'));
});

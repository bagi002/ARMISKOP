import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, press } from './frontendDomHarness.js';

// REQ-SW-1210 (#583): dok se partija kreira povratak je onemogućen; neuspjeh ga vraća.
const src = (path) => fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url));
const { default: CreateSimulationPage } = loadFrontendModule(src('pages/CreateSimulationPage.jsx'));
const MAP = { data: { id: 'prvi', name: 'Prvi scenarij', source: 'builtin', template: {
  id: 'prvi', name: 'Prvi scenarij', suggestedStartYear: 1950,
  states: [{ name: 'Alfa', cities: [{ name: 'Grad' }] }, { name: 'Susjed', cities: [{ name: 'Selo' }] }],
  scenario: { nationalities: [{ id: 'n', name: 'Narod' }], stateNationalities: { Alfa: 'n', Susjed: 'n' } }
} } };

async function openBriefing(t) {
  const answer = holdFetch();
  const view = await mount(React.createElement(CreateSimulationPage), { path: '/simulations/new?mode=single_player&map=prvi' });
  t.after(() => view.unmount());
  await answer('GET', '/maps/prvi', MAP);
  await click(view.container.querySelector('.ng-state-pick'));
  await click(findButton(view.container, 'Dalje'));
  const step = () => view.container.querySelector('.is-current').textContent;
  assert.equal(step(), 'Pregled');
  const back = () => view.container.querySelector('.mm-back');
  return { answer, view, step, back };
}

test('Esc i Nazad tokom kreiranja ne vraćaju korak, a odgovor vodi u partiju', async (t) => {
  const { answer, view, step, back } = await openBriefing(t);
  await click(findButton(view.container, 'Kreiraj partiju'));
  assert.match(view.container.textContent, /Kreiranje…/);
  assert.ok(back().hasAttribute('disabled'), 'Nazad je onemogućen dok se partija kreira');
  await press('Escape');
  await click(back());
  assert.equal(step(), 'Pregled', 'povratak se ne dešava dok zahtjev traje');
  await answer('POST', '/simulations', { data: { id: 'sim-7' } });
  assert.equal(view.location.pathname, '/simulations/sim-7');
});

test('neuspjeh kreiranja vraća mogućnost povratka', async (t) => {
  const { answer, view, step, back } = await openBriefing(t);
  await click(findButton(view.container, 'Kreiraj partiju'));
  await answer('POST', '/simulations', { message: 'Server je zauzet.' }, 500);
  assert.match(view.container.textContent, /Server je zauzet\./);
  assert.ok(!back().hasAttribute('disabled'));
  await press('Escape');
  assert.equal(step(), 'Države');
  assert.equal(view.location.pathname, '/simulations/new');
});

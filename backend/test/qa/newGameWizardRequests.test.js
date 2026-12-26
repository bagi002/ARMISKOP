import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1185 (#558): u čarobnjaku nove igre važi samo odgovor za trenutni izbor scenarija.

const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const { default: CreateSimulationPage } = loadFrontendModule(src('pages/CreateSimulationPage.jsx'));
const summary = (id, name) => ({ id, name, source: 'builtin', stateCount: 2, territoryCount: 2, totalKm2: 1000, recommendedPlayers: { min: 1, max: 2 }, suggestedStartYear: 1950 });
const CATALOG = { data: [summary('prvi', 'Prvi scenarij'), summary('drugi', 'Drugi scenarij')] };
const template = (id, name, state) => ({ data: { ...summary(id, name), template: {
  id, name, suggestedStartYear: 1950, states: [{ name: state, cities: [{ name: 'Grad' }] }, { name: 'Susjed', cities: [{ name: 'Selo' }] }],
  scenario: { nationalities: [{ id: 'n', name: 'Narod' }], stateNationalities: { [state]: 'n', Susjed: 'n' } }
} } });
const PRVI = template('prvi', 'Prvi scenarij', 'Alfa');
const DRUGI = template('drugi', 'Drugi scenarij', 'Beta');

async function openScenarioStep(t, path = '/simulations/new?mode=single_player') {
  const answer = holdFetch();
  const view = await mount(React.createElement(CreateSimulationPage), { path });
  t.after(() => view.unmount());
  const text = () => view.container.textContent;
  const row = (name) => view.container.querySelectorAll('.mm-library-item').find((item) => item.textContent.includes(name));
  // Otvara red kao igrač: klik pa Enter.
  const open = async (name) => { await click(row(name)); await press('Enter'); };
  const step = () => view.container.querySelector('.is-current').textContent;
  return { answer, view, text, row, open, step };
}

test('obrnut redoslijed odgovora: važi drugi izbor i korak se pomjera samo jednom', async (t) => {
  const { answer, text, row, open, step } = await openScenarioStep(t);
  await answer('GET', '/maps', CATALOG);
  await open('Prvi scenarij');
  assert.match(text(), /Otvara se scenarij „Prvi scenarij“/);
  assert.match(row('Prvi scenarij').textContent, /Otvara se…/);
  await open('Drugi scenarij');
  assert.match(text(), /Otvara se scenarij „Drugi scenarij“/);
  assert.doesNotMatch(row('Prvi scenarij').textContent, /Otvara se/);
  await answer('GET', '/maps/drugi', DRUGI);
  assert.equal(step(), 'Države');
  await answer('GET', '/maps/prvi', PRVI);
  assert.equal(step(), 'Države', 'zakašnjeli odgovor ne preskače dodjelu država');
  assert.match(text(), /Beta/);
  assert.doesNotMatch(text(), /Alfa/);
});

test('stariji odgovor koji stigne prvi ne otvara korak dok se čeka noviji izbor', async (t) => {
  const { answer, text, open, step } = await openScenarioStep(t);
  await answer('GET', '/maps', CATALOG);
  await open('Prvi scenarij');
  await open('Drugi scenarij');
  await answer('GET', '/maps/prvi', PRVI);
  assert.equal(step(), 'Scenarij');
  assert.match(text(), /Otvara se scenarij „Drugi scenarij“/);
  await answer('GET', '/maps/drugi', DRUGI);
  assert.equal(step(), 'Države');
  assert.match(text(), /Beta/);
});

for (const [name, goBack] of [['Esc', () => press('Escape')], ['Nazad', (view) => click(findButton(view.container, 'Nazad'))]]) {
  test(`${name} tokom učitavanja poništava izbor`, async (t) => {
    const { answer, view, text, open, step } = await openScenarioStep(t);
    await answer('GET', '/maps', CATALOG);
    await open('Prvi scenarij');
    await goBack(view);
    assert.equal(step(), 'Način igre');
    await answer('GET', '/maps/prvi', PRVI);
    assert.equal(step(), 'Način igre', 'odgovor poslije povratka ne pomjera korak');
    await click(findButton(view.container, 'Samostalna igra'));
    assert.equal(step(), 'Scenarij');
    await answer('GET', '/maps', CATALOG);
    assert.doesNotMatch(text(), /Otvara se/);
    await open('Prvi scenarij');
    await answer('GET', '/maps/prvi', PRVI);
    assert.equal(step(), 'Države', 'isti scenarij se poslije povratka može ponovo otvoriti');
  });
}

test('greška starog zahtjeva se ne prikazuje, a greška važećeg vraća spisak u upotrebu', async (t) => {
  const { answer, text, open, step } = await openScenarioStep(t);
  await answer('GET', '/maps', CATALOG);
  await open('Prvi scenarij');
  await open('Drugi scenarij');
  await answer('GET', '/maps/prvi', { message: 'Stara greška' }, 500);
  assert.doesNotMatch(text(), /Stara greška/);
  assert.match(text(), /Otvara se scenarij „Drugi scenarij“/);
  await answer('GET', '/maps/drugi', { message: 'Scenarij nije dostupan' }, 500);
  assert.equal(step(), 'Scenarij');
  assert.match(text(), /Scenarij nije dostupan/);
  assert.doesNotMatch(text(), /Otvara se/);
  await open('Drugi scenarij');
  assert.doesNotMatch(text(), /Scenarij nije dostupan/, 'novi pokušaj sklanja staru grešku');
  await answer('GET', '/maps/drugi', DRUGI);
  assert.equal(step(), 'Države');
});

test('ulaz iz kataloga (?map=) ostaje važeći i poslije povratka na način igre', async (t) => {
  const { answer, view, text, step } = await openScenarioStep(t, '/simulations/new?mode=single_player&map=prvi');
  assert.equal(step(), 'Države');
  await press('Escape');
  assert.equal(step(), 'Način igre');
  await answer('GET', '/maps/prvi', PRVI);
  assert.equal(step(), 'Način igre');
  await click(findButton(view.container, 'Samostalna igra'));
  assert.equal(step(), 'Države');
  assert.match(text(), /Alfa/);
});

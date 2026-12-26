import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { listPlayableSlots } from '../../../shared/game/confederationPlay.js';
import { evaluateStartDifficulty } from '../../../shared/game/startDifficulty.js';
import { buildNeighborRows, buildStartFacts, describeFirstGoal, resolveMapPick } from '../../../frontend/src/utils/newGameStateProfile.js';
import { buildPreviewRequest } from '../../../frontend/src/utils/mapCatalogUi.js';
import { computeLayoutResult } from '../../../frontend/src/utils/mapLayoutCompute.js';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1438 (Issue #884): izbor države na karti, ocjena težine iz scenarija i uvod sa prvim ciljem.
const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const balkanika = JSON.parse(readFileSync(new URL('../../src/presets/maps/balkan-1950.json', import.meta.url), 'utf8'));
const layout = computeLayoutResult(buildPreviewRequest(balkanika).request);
const slots = listPlayableSlots(balkanika);
const slotOf = (name) => slots.find((slot) => slot.name === name);
const judge = (name, template = balkanika) => evaluateStartDifficulty(template, slotOf(name), layout.neighbors);

test('težina se računa iz scenarija i svaki poen ima razlog', () => {
  assert.deepEqual(['FNR Jugoslavija', 'NR Bugarska', 'NR Rumunija', 'NR Albanija'].map((name) => judge(name).label), ['Teško', 'Srednje', 'Lako', 'Teško']);
  const federation = judge('FNR Jugoslavija');
  assert.equal(federation.score, federation.reasons.reduce((sum, reason) => sum + reason.points, 0));
  const text = federation.reasons.map((reason) => reason.text).join(' ');
  assert.match(text, /Jači susjed po broju stanovnika: NR Rumunija\./);
  assert.match(text, /Loši odnosi: Kraljevina Grčka, Mađarska\./);
  assert.match(text, /Početna kasa je prazna\./);
  assert.match(text, /Nezadovoljne republike: NR Hrvatska\./);
  assert.match(text, /Kasnije traže nezavisnost: NR Slovenija \(1980\)/);
  assert.match(judge('NR Slovenija').reasons.at(-1).text, /odbranu vodi konfederacija/);
});

test('promjena podataka scenarija mijenja ocjenu', () => {
  const calmer = structuredClone(balkanika);
  calmer.scenario.relations = [];
  assert.equal(judge('FNR Jugoslavija', calmer).score, judge('FNR Jugoslavija').score - 2);
  const armed = structuredClone(balkanika);
  for (const name of Object.keys(armed.scenario.armies)) armed.scenario.armies[name] = [{ name: `Vojska ${name}`, personnel: name === 'NR Rumunija' ? 1000 : 9000 }];
  assert.match(judge('NR Rumunija', armed).reasons[0].text, /po ljudstvu vojske/);
});

test('mapa bez podataka nema ocjenu, a dosije i cilj ipak rade', () => {
  const custom = { states: [{ name: 'Alfa', territoryKm2: 1000, cities: ['Grad'] }, { name: 'Beta' }] };
  const [alfa] = listPlayableSlots(custom);
  assert.equal(evaluateStartDifficulty(custom, alfa, { s0: ['s1'], s1: ['s0'] }), null);
  assert.equal(evaluateStartDifficulty(balkanika, slotOf('NR Bugarska'), null), null, 'bez karte nema ocjene');
  assert.deepEqual(buildStartFacts(custom, alfa).map((fact) => fact.label), ['Teritorija', 'Gradovi', 'Početna kasa', 'Vojska na početku']);
  assert.deepEqual(buildNeighborRows(custom, alfa, { s0: ['s1'] }).map((row) => row.name), ['Beta']);
  assert.equal(describeFirstGoal(custom, alfa, 1950).title, 'Učvrsti državu');
});

test('dosije čuva sve podatke kartice, a cilj prati početnu godinu', () => {
  const facts = Object.fromEntries(buildStartFacts(balkanika, slotOf('FNR Jugoslavija')).map((fact) => [fact.label, fact.value]));
  assert.equal(facts['Teritorija'], '250.200 km²');
  assert.equal(facts['Nacionalnost'], 'Jugosloveni');
  assert.equal(facts['Vojska na početku'], 'Bez vojske');
  assert.match(describeFirstGoal(balkanika, slotOf('FNR Jugoslavija'), 1945).text, /Sačuvaj republike na okupu/);
  assert.match(describeFirstGoal(balkanika, slotOf('NR Slovenija'), 1985).text, /Izbori nezavisnost od države FNR Jugoslavija/);
  assert.deepEqual(buildNeighborRows(balkanika, slotOf('NR Albanija'), layout.neighbors).map((row) => [row.name, row.relation]), [['Kraljevina Grčka', '0'], ['FNR Jugoslavija', '+45']]);
});

test('klik na kartu prvo bira konfederaciju, pa republiku, pa opet konfederaciju', () => {
  assert.equal(resolveMapPick(slots, 's1', 's0m2'), 's0');
  assert.equal(resolveMapPick(slots, 's0', 's0m2'), 's0m2');
  assert.equal(resolveMapPick(slots, 's0m2', 's0m3'), 's0m3');
  assert.equal(resolveMapPick(slots, 's0m3', 's0m3'), 's0');
  assert.equal(resolveMapPick(slots, 's0', 's3'), 's3');
});

const meta = { id: balkanika.id, name: balkanika.name, source: 'builtin', stateCount: 6, territoryCount: 11, totalKm2: 829000, recommendedPlayers: { min: 1, max: 6 }, suggestedStartYear: 1945 };

async function openChoice(t) {
  const { default: Page } = loadFrontendModule(src('pages/CreateSimulationPage.jsx'));
  const answer = holdFetch();
  const view = await mount(React.createElement(Page), { path: '/simulations/new?mode=single_player' });
  t.after(() => view.unmount());
  const step = () => view.container.querySelector('.is-current').textContent;
  await answer('GET', '/maps', { data: [meta, { ...meta, id: 'uskoro', name: 'Kasnije', comingSoon: true }] });
  await answer('GET', `/maps/${meta.id}`, { data: { ...meta, template: balkanika } });
  return { answer, view, step, shows: (name) => assert.ok(view.container.querySelector('.ng-dossier').textContent.startsWith(name), name) };
}

test('jedini mogući scenarij se preskače, a partija počinje u dva klika poslije načina igre', async (t) => {
  const { answer, view, step, shows } = await openChoice(t);
  assert.equal(step(), 'Države');
  shows('FNR Jugoslavija');
  assert.match(view.container.textContent, /Težina: Teško/);
  await click(view.container.querySelector('[data-territory="s1"]'));
  shows('NR Bugarska');
  await click(findButton(view.container, 'Kraljevina Grčka'));
  shows('Kraljevina Grčka');
  await click(findButton(view.container, 'Vodi ovu državu'));
  assert.equal(step(), 'Pregled');
  assert.match(view.container.textContent, /Januar 1945\. Vodiš državu Kraljevina Grčka\.Prvi cilj/);
  await click(findButton(view.container, 'Započni partiju'));
  await answer('POST', '/simulations', { data: { id: 7 } });
  assert.equal(view.location.pathname, '/simulations/7');
});

test('„Započni odmah“ preskače pregled, a povratak pokazuje spisak scenarija', async (t) => {
  const { answer, view, step } = await openChoice(t);
  await press('Escape');
  assert.equal(step(), 'Scenarij', 'povratak ne bira scenarij ponovo');
  await answer('GET', '/maps', { data: [meta] });
  assert.equal(step(), 'Scenarij');
  await click(findButton(view.container, 'Dalje sa ovim scenarijem'));
  assert.equal(step(), 'Države');
  await click(findButton(view.container, 'Započni odmah'));
  await answer('POST', '/simulations', { data: { id: 9 } });
  assert.equal(view.location.pathname, '/simulations/9');
});

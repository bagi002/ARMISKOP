import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { FakeElement } from '../helpers/frontendFakeDom.js';

// Editor mapa na Komandnom stolu (REQ-SW-1461, Issue #882): iste radnje i podaci kao u starom prikazu, isti zapis mape.
const SRC = new URL('../../../frontend/src/', import.meta.url);
const load = (path) => loadFrontendModule(new URL(path, SRC).pathname);
const h = React.createElement;
const template = JSON.parse(readFileSync(new URL('../../src/presets/maps/balkan-1950.json', import.meta.url), 'utf8'));
const { templateToDraft, MAP_EDITOR_STEPS } = load('utils/mapDraftUi.js');
const desk = load('utils/mapEditorDeskUi.js');
const { UiStyleProvider } = load('context/UiStyleContext.jsx');
const { ConfirmProvider } = load('components/ui/index.js');
const useMapDraft = load('hooks/useMapDraft.js').default;
const StepView = load('components/mapeditor/MapEditorStepView.jsx').default;
// Platno Dekora crta na Canvas-u, kojeg u testu nema; porede se samo alati uz njega.
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} quadraticCurveTo() {} bezierCurveTo() {} arc() {} addPath() {} };
globalThis.ResizeObserver ??= class { observe() {} disconnect() {} };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
FakeElement.prototype.getContext = () => ({});
const wait = (ms) => React.act(() => new Promise((resolve) => setTimeout(resolve, ms)));

async function open(t, style) {
  const seen = {};
  function Editor() {
    const [stepKey, setStepKey] = React.useState('states');
    const draft = useMapDraft(React.useMemo(() => templateToDraft(template), []), { stepKey });
    Object.assign(seen, { draft, setStepKey });
    return h(ConfirmProvider, null, h(UiStyleProvider, { value: style }, h(StepView, { stepKey, draft })));
  }
  const view = await mount(h(Editor));
  t.after(() => view.unmount());
  const go = async (key) => {
    await React.act(async () => seen.setStepKey(key));
    for (let tries = 0; key !== 'states' && !seen.draft.editor.isResultCurrent && tries < 100; tries += 1) await wait(50);
  };
  return { seen, go, root: view.container };
}

// Potpis svake kontrole bez položaja na ekranu: vrsta, vrijednost i natpis.
const controls = (root) => [...root.querySelectorAll('button'), ...root.querySelectorAll('input'), ...root.querySelectorAll('select'), ...root.querySelectorAll('textarea')]
  .filter((node) => !/ks-me-(row|pick)/.test(node.getAttribute('class') ?? '') && node.getAttribute('type') !== 'search')
  .map((node) => [node.tagName, node.getAttribute('type') ?? '', node.value ?? '', node.getAttribute('placeholder') ?? '', node.tagName === 'BUTTON' ? node.textContent : ''].join('|').toLowerCase());
const tally = (list) => list.reduce((counts, key) => counts.set(key, (counts.get(key) ?? 0) + 1), new Map());

async function collect(editor) {
  const picks = () => editor.root.querySelectorAll('button').filter((node) => /ks-me-(row|pick)/.test(node.getAttribute('class') ?? ''));
  if (!picks().length) return controls(editor.root);
  const all = [];
  for (let index = 0; index < picks().length; index += 1) {
    await click(picks()[index]);
    all.push(...controls(editor.root));
  }
  return all;
}

test('svaka kontrola i vrijednost starog prikaza postoji u svih sedam koraka, a gledanje ne mijenja nacrt', async (t) => {
  const classic = await open(t, null);
  const komanda = await open(t, 'komanda');
  for (const { key } of MAP_EDITOR_STEPS) {
    await classic.go(key);
    await komanda.go(key);
    const before = tally(await collect(classic));
    const after = tally(await collect(komanda));
    assert.ok(before.size >= (key === 'preview' ? 3 : 7), `${key}: ${before.size}`);
    assert.deepEqual([...before].filter(([control, count]) => (after.get(control) ?? 0) < count).slice(0, 5), [], key);
  }
  assert.equal(komanda.seen.draft.isDirty, false);
  assert.deepEqual(komanda.seen.draft.payload, classic.seen.draft.payload, 'mapa se čuva isto iz oba prikaza');
});

test('izabrana država ostaje ista kroz korake, a brisanje popunjene traži potvrdu', async (t) => {
  const editor = await open(t, 'komanda');
  const pressed = () => editor.root.querySelectorAll('button').filter((node) => node.getAttribute('aria-pressed') === 'true').map((node) => node.textContent);
  await click(editor.root.querySelectorAll('button').find((node) => /NR Rumunija/.test(node.textContent)));
  await editor.go('scenario');
  assert.match(pressed()[0], /NR Rumunija/);
  await editor.go('nationalities');
  assert.match(pressed()[0], /NR Rumunija.*Rumuni/);
  await editor.go('states');
  const count = editor.seen.draft.states.length;
  await click(findButton(editor.root, 'Obriši državu'));
  assert.equal(editor.seen.draft.states.length, count, 'prije potvrde se ništa ne briše');
  const confirm = document.body.querySelectorAll('button').filter((node) => /Obriši državu/.test(node.textContent)).at(-1);
  await click(confirm);
  assert.equal(editor.seen.draft.states.length, count - 1);
  assert.ok(!editor.seen.draft.states.some((state) => state.name === 'NR Rumunija'));
  assert.match(pressed()[0], /NR Albanija/, 'izbor prelazi na susjednu državu u spisku');
});

test('spisak: redovi država, ključ izbora i opis onoga što je zadato', () => {
  const states = [
    { name: '', type: 'standard', memberStates: [] },
    { name: 'Savez', type: 'confederation', startingBudgetEur: '5000', memberStates: [{ name: 'A', startingBudgetEur: '1', territoryKm2: '300', contributionPercent: '5' }, { name: 'B', startingBudgetEur: '1', territoryKm2: '200', contributionPercent: '5' }] },
    { name: 'Sever', type: 'standard', startingBudgetEur: '', territoryKm2: '100', memberStates: [] }
  ];
  const picks = desk.buildStatePicks(states, states.slice(1));
  assert.deepEqual(picks.map((pick) => [pick.name, pick.key, pick.mapKeys]), [
    ['Savez', '1', ['s0m0', 's0m1']], ['A', '1.0', ['s0m0']], ['B', '1.1', ['s0m1']], ['Sever', '2', ['s1']]
  ]);
  assert.equal(desk.resolvePick(picks, '1.7').name, 'Savez');
  assert.equal(desk.resolvePick(picks, '9').name, 'Savez');
  assert.equal(desk.resolvePick([], '1'), null);
  const rows = states.map((state, index) => desk.describeStateRow(state, index));
  assert.deepEqual(rows.map((row) => [row.name, row.type, row.territory, row.status]), [
    ['Nova država', 'Obična država', '—', 'Prazno'], ['Savez', 'Konfederacija · 2 članice', '500 km²', 'Popunjeno'], ['Sever', 'Obična država', '100 km²', 'Nepotpuno']
  ]);
  const scenario = { armies: { A: [{ name: 'x' }], B: [] }, nameSchedule: { A: [{ name: 'C' }] }, nationalities: [{ id: 'n1', name: 'Narod' }], stateNationalities: { A: 'n1' } };
  assert.equal(desk.describeScenarioSetup(scenario, { name: 'A' }), '1 vojska · 1 promjena imena');
  assert.equal(desk.describeScenarioSetup(scenario, { name: 'B' }), 'bez vojske');
  assert.equal(desk.describeScenarioSetup(scenario, { name: 'Sever' }), 'podrazumijevana vojska');
  assert.deepEqual(desk.describeTitular(scenario, { name: 'A' }), { text: 'Narod', isMissing: false });
  assert.deepEqual(desk.describeTitular(scenario, { name: 'B' }), { text: 'Nije izabrana', isMissing: true });
});

test('okvir editora i njegova učitavanja su u stilu, a stari prikaz ostaje iza prekidača', () => {
  const read = (path) => readFileSync(new URL(path, SRC), 'utf8');
  const modules = load('utils/uiModules.js');
  assert.equal(modules.getModuleView('mapEditor'), 'komanda');
  assert.match(read('components/mapeditor/MapEditorWorkspace.jsx'), /<StyleScope active={desk} className={desk \? 'me-root ks-map-editor' : 'me-root'}>/);
  assert.equal((read('pages/MapEditorPage.jsx').match(/<StyleScope active={desk}/g) ?? []).length, 2);
});

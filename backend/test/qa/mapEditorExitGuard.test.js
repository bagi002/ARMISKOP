import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDraftSignature, emptyMapDraft } from '../../../frontend/src/utils/mapDraftUi.js';
import { describeExitRisk } from '../../../frontend/src/utils/mapEditorUi.js';
import { createFakeWindow, mountInBrowserRouter, requireFrontend, settle } from '../helpers/browserHistoryHarness.js';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1201 (#574): svaki izlaz iz editora sa izmjenama traži potvrdu, i Nazad i Naprijed pregledača.
const SRC = new URL('../../../frontend/src/', import.meta.url);
const load = (path) => loadFrontendModule(new URL(path, SRC).pathname).default;
const React = requireFrontend('react');
const { Route, Routes, useNavigate } = requireFrontend('react-router-dom');
const h = React.createElement;

async function openEditor({ entries = ['/', '/maps', '/maps/new', '/simulations'], at = 2 } = {}) {
  const useMapExitGuard = load('hooks/useMapExitGuard.js');
  const win = createFakeWindow(entries, at);
  loadFrontendModule(new URL('utils/historyExitGuard.js', SRC).pathname).installHistoryExitGuard(win);
  const view = { screen: '', mounts: 0 };
  function Editor() {
    const navigate = useNavigate();
    const [text, setText] = React.useState('');
    const [id] = React.useState(() => { view.mounts += 1; return view.mounts; });
    const guard = useMapExitGuard({ isDirty: text !== '', onLeave: React.useCallback(() => navigate('/maps'), [navigate]) });
    Object.assign(view, { screen: 'editor', text, setText, guard, id });
    return null;
  }
  const Other = ({ name }) => { view.screen = name; return null; };
  const unmount = await mountInBrowserRouter(win, h(Routes, null,
    h(Route, { path: '/maps/new', element: h(Editor) }),
    h(Route, { path: '/maps', element: h(Other, { name: 'katalog' }) }),
    h(Route, { path: '*', element: h(Other, { name: 'drugo' }) })));
  const act = async (action) => { action(); await settle(); };
  return { win, view, act, unmount };
}

test('Nazad sa izmjenama otvara potvrdu; odustajanje zadržava isti editor, sadržaj i historiju', async () => {
  const { win, view, act, unmount } = await openEditor();
  const urls = win.urls();
  await act(() => view.setText('nacrt'));
  const { id } = view;
  await act(() => win.history.go(-1));
  assert.equal(view.screen, 'editor');
  assert.equal(view.guard.isExitOpen, true);
  assert.equal(win.location.pathname, '/maps/new', 'adresa je vraćena na editor');
  await act(() => view.guard.cancelExit());
  assert.equal(view.guard.isExitOpen, false);
  assert.deepEqual([view.text, view.id], ['nacrt', id], 'editor nije ponovo montiran');
  assert.deepEqual(win.urls(), urls, 'nema duplih unosa, a Naprijed je ostao');
  await act(() => win.history.go(-1));
  assert.equal(view.guard.isExitOpen, true, 'i drugi pokušaj pita');
  await unmount();
});

test('potvrda nastavlja traženi korak: Nazad, Naprijed i skok preko više unosa', async () => {
  for (const [delta, screen, path] of [[-1, 'katalog', '/maps'], [1, 'drugo', '/simulations'], [-2, 'drugo', '/']]) {
    const { win, view, act, unmount } = await openEditor();
    const urls = win.urls();
    await act(() => view.setText('nacrt'));
    await act(() => win.history.go(delta));
    assert.equal(view.guard.isExitOpen, true, `korak ${delta} pita`);
    await act(() => view.guard.confirmExit());
    assert.deepEqual([view.screen, win.location.pathname], [screen, path]);
    assert.deepEqual(win.urls(), urls);
    await unmount();
  }
});

test('ponovljeno Nazad dok je potvrda otvorena ne izlazi iz editora', async () => {
  const { win, view, act, unmount } = await openEditor();
  await act(() => view.setText('nacrt'));
  await act(() => { win.history.go(-1); win.history.go(-1); });
  await act(() => win.history.go(-1));
  assert.deepEqual([view.screen, view.guard.isExitOpen, win.location.pathname], ['editor', true, '/maps/new']);
  await unmount();
});

test('bez izmjena Nazad i „Izađi“ izlaze odmah; sa izmjenama „Izađi“ pita, a čuvanje uklanja pitanje', async () => {
  const clean = await openEditor();
  await clean.act(() => clean.win.history.go(-1));
  assert.equal(clean.view.screen, 'katalog');
  await clean.unmount();

  const { view, act, unmount } = await openEditor();
  await act(() => view.setText('nacrt'));
  await act(() => view.guard.requestExit());
  assert.deepEqual([view.screen, view.guard.isExitOpen], ['editor', true]);
  await act(() => view.setText(''));
  assert.equal(view.guard.isExitOpen, false, 'sačuvano: nema više šta da se pita');
  await act(() => view.guard.requestExit());
  assert.equal(view.screen, 'katalog');
  await unmount();
});

test('potpis nacrta: netaknuta mapa je čista i kad raspored dopuni položaje, a svaki unos je izmjena', () => {
  const draft = emptyMapDraft();
  const facts = {
    name: 'M', description: '', startYear: '2026', draftStates: [{ name: 'A' }], layout: { seed: 's', anchors: {}, colors: {} },
    cityNames: {}, cityCells: {}, decor: draft.decor, scenario: {}, cityNationalities: {}
  };
  const base = buildDraftSignature(facts);
  const point = { x: 0.2, y: 0.3 };
  const filled = { ...facts.layout, anchors: { s0: point }, autoAnchors: { s0: point } };
  assert.equal(buildDraftSignature({ ...facts, layout: filled }), base);
  assert.notEqual(buildDraftSignature({ ...facts, layout: { ...filled, anchors: { s0: { x: 0.5, y: 0.3 } } } }), base, 'prevučena država');
  assert.notEqual(buildDraftSignature({ ...facts, layout: { ...filled, autoLayoutRuns: 1 } }), base);
  for (const change of [{ name: 'N' }, { description: 'o' }, { startYear: '1990' }, { draftStates: [] }, { cityNames: { s0: ['G'] } }]) {
    assert.notEqual(buildDraftSignature({ ...facts, ...change }), base, JSON.stringify(change));
  }
});

test('otvorena sačuvana mapa je čista prije računanja rasporeda, a rana izmjena ostaje nesačuvana', async () => {
  const useMapDraft = load('hooks/useMapDraft.js');
  const { templateToDraft } = loadFrontendModule(new URL('utils/mapDraftUi.js', SRC).pathname);
  const template = JSON.parse(readFileSync(new URL('../../src/presets/maps/westeros.json', import.meta.url), 'utf8'));
  const view = {};
  function Probe() {
    const [initial] = React.useState(() => templateToDraft({ ...template, states: template.states.map((state) => ({ ...state, anchor: undefined })) }));
    const [stepKey, setStepKey] = React.useState('states');
    Object.assign(view, { draft: useMapDraft(initial, { stepKey }), setStepKey });
    return null;
  }
  const unmount = await mountInBrowserRouter(createFakeWindow(['/']), h(Probe));
  assert.equal(view.draft.isDirty, false, 'korak Države, raspored još nije računat');
  view.setStepKey('layout');
  for (let wait = 0; wait < 100 && !view.draft.editor.isResultCurrent; wait += 1) await settle();
  await settle();
  assert.ok(Object.keys(view.draft.editor.state.anchors).length > 0, 'raspored je dopunio položaje');
  assert.equal(view.draft.isDirty, false);
  view.setStepKey('states');
  view.draft.setName('Drugo ime');
  await settle();
  view.setStepKey('layout');
  await settle();
  assert.equal(view.draft.isDirty, true, 'računanje rasporeda ne proglašava izmjenu sačuvanom');
  await unmount();
});

test('zaštita historije se prijavljuje prije rutera', () => {
  const main = readFileSync(new URL('main.jsx', SRC), 'utf8');
  assert.ok(main.indexOf('installHistoryExitGuard();') > 0);
  assert.ok(main.indexOf('installHistoryExitGuard();') < main.indexOf('ReactDOM.createRoot('));
});

test('tekst potvrde kaže šta se gubi', () => {
  assert.match(describeExitRisk({ hasRecord: true }), /posljednja sačuvana verzija/);
  assert.match(describeExitRisk({ hasRecord: false }), /neće se pojaviti u katalogu/);
  assert.match(describeExitRisk({ isSaving: true, hasRecord: true }), /Čuvanje mape još traje/);
});

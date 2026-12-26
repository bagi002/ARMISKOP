import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFakeWindow, mountInBrowserRouter, requireFrontend, settle } from '../helpers/browserHistoryHarness.js';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1202 (#575): unos dok čuvanje traje se ne gubi, a poruka govori o onome što je stvarno upisano.
const SRC = new URL('../../../frontend/src/', import.meta.url);
const load = (path) => loadFrontendModule(new URL(path, SRC).pathname);
const React = requireFrontend('react');
const { Route, Routes, useNavigate } = requireFrontend('react-router-dom');
const h = React.createElement;
const template = JSON.parse(readFileSync(new URL('../../src/presets/maps/westeros.json', import.meta.url), 'utf8'));
const READY = { message: '', target: null };
const noop = () => {};

// Isti hookovi i isti ključ kao MapEditorPage i MapEditorWorkspace, bez iscrtavanja; server odgovara kad test to kaže.
async function openEditor(t, url) {
  const win = createFakeWindow(['/maps', url]);
  load('utils/historyExitGuard.js').installHistoryExitGuard(win);
  const server = { writes: [], reads: 0 };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (address, options = {}) => {
    const reply = (ok, body) => ({ ok, json: async () => body });
    if (!options.method) {
      server.reads += 1;
      const id = address.split('/').pop();
      return Promise.resolve(reply(true, { data: { id, name: 'Westeros', source: id.startsWith('moja-') ? 'custom' : 'builtin', template: { ...template, id } } }));
    }
    const body = JSON.parse(options.body);
    return new Promise((resolve) => {
      server.writes.push({
        method: options.method, path: new URL(address).pathname, body,
        succeed: (id) => resolve(reply(true, { data: { id, name: body.name, source: 'custom', template: { ...template, id, name: body.name } } })),
        fail: () => resolve(reply(false, { message: 'Baza je zauzeta.' }))
      });
    });
  };
  const useMapEditorSession = load('hooks/useMapEditorSession.js').default;
  const useMapDraft = load('hooks/useMapDraft.js').default;
  const useMapEditorSave = load('hooks/useMapEditorSave.js').default;
  const useMapExitGuard = load('hooks/useMapExitGuard.js').default;
  const { emptyMapDraft, templateToDraft } = load('utils/mapDraftUi.js');
  const view = { mounts: new Set() };
  function Workspace({ mapId, sessionKey, initial }) {
    const navigate = useNavigate();
    const [mark] = React.useState(() => ({}));
    const [stepKey, setStepKey] = React.useState('states');
    const draft = useMapDraft(initial, { stepKey });
    const saving = useMapEditorSave({ draft: { ...draft, layoutStatus: 'ready' }, mapId, sessionKey, obstacle: READY, onBlocked: noop });
    const guard = useMapExitGuard({ isDirty: draft.isDirty, onLeave: () => navigate('/maps') });
    React.useEffect(() => { view.mounts.add(mark); }, [mark]);
    Object.assign(view, { screen: 'editor', mapId, draft, saving, guard, stepKey, setStepKey });
    return null;
  }
  function Page() {
    const { mapId, sessionKey, status, map } = useMapEditorSession();
    if (status !== 'ready') return null;
    const isBuiltin = map?.source === 'builtin' && map.id === mapId;
    return h(Workspace, { key: sessionKey, sessionKey, mapId: isBuiltin ? null : mapId, initial: map ? templateToDraft(map.template) : emptyMapDraft() });
  }
  const Catalog = () => { view.screen = 'katalog'; return null; };
  const unmount = await mountInBrowserRouter(win, h(Routes, null,
    h(Route, { path: '/maps', element: h(Catalog) }),
    h(Route, { path: '/maps/new', element: h(Page) }),
    h(Route, { path: '/maps/:mapId/edit', element: h(Page) })));
  t.after(async () => {
    await unmount();
    globalThis.fetch = originalFetch;
  });
  return { win, server, view, act: async (action) => { action(); await settle(); } };
}

test('nova mapa: unos tokom čuvanja ostaje, poruka to kaže, a sljedeće čuvanje ide na istu mapu', async (t) => {
  const { win, server, view, act } = await openEditor(t, '/maps/new');
  await act(() => { view.draft.setName('Prva'); view.setStepKey('scenario'); });
  await act(() => { view.saving.save(); view.saving.save(); });
  assert.deepEqual(server.writes.map((write) => [write.method, write.body.name]), [['POST', 'Prva']], 'dupli pritisak šalje jedan zahtjev');
  await act(() => { view.draft.setName('Prva dopunjena'); view.draft.setStartYear('1990'); });
  await act(() => server.writes[0].succeed('moja-7'));
  assert.equal(win.location.pathname, '/maps/moja-7/edit');
  assert.deepEqual([view.mapId, view.draft.name, view.draft.startYear, view.stepKey], ['moja-7', 'Prva dopunjena', '1990', 'scenario']);
  assert.equal(view.mounts.size, 1, 'editor se ne montira ponovo');
  assert.equal(view.guard.isExitOpen, false, 'prelaz na adresu nove mape ne otvara potvrdu');
  assert.equal(view.draft.isDirty, true);
  assert.match(view.saving.notice.text, /^Mapa „Prva“ je sačuvana\. Izmjene unesene dok je čuvanje trajalo još nisu sačuvane/);
  await act(() => win.history.go(-1));
  assert.deepEqual([view.screen, view.guard.isExitOpen], ['editor', true], 'naknadni unos se i dalje čuva potvrdom');
  await act(() => view.guard.cancelExit());
  await act(() => { view.saving.save(); });
  assert.deepEqual([server.writes[1].method, server.writes[1].path, server.writes[1].body.suggestedStartYear], ['PUT', '/api/maps/moja-7', '1990']);
  await act(() => server.writes[1].succeed('moja-7'));
  assert.equal(view.saving.notice.text, 'Mapa „Prva dopunjena“ je sačuvana.');
  assert.equal(view.draft.isDirty, false);
  await act(() => win.history.go(-1));
  assert.equal(view.screen, 'katalog', 'sačuvana mapa izlazi bez potvrde');
});

test('kopija: bez naknadnog unosa dobija novo ime i čista je; naknadno ime igrača ima prednost', async (t) => {
  const { win, server, view, act } = await openEditor(t, '/maps/moja-3/edit');
  await act(() => { view.saving.saveAsNew(); });
  assert.deepEqual([server.writes[0].method, server.writes[0].body.name], ['POST', 'Westeros (izmjena)']);
  await act(() => server.writes[0].succeed('moja-8'));
  assert.deepEqual([win.location.pathname, view.mapId, view.draft.name, view.draft.isDirty], ['/maps/moja-8/edit', 'moja-8', 'Westeros (izmjena)', false]);
  await act(() => { view.saving.saveAsNew(); });
  await act(() => { view.draft.setName('Moje ime'); view.draft.setDescription('dodato'); });
  await act(() => server.writes[1].succeed('moja-9'));
  assert.deepEqual([view.mapId, view.draft.name, view.draft.description, view.draft.isDirty], ['moja-9', 'Moje ime', 'dodato', true]);
  assert.equal(view.mounts.size, 1);
  assert.match(view.saving.notice.text, /još nisu sačuvane/);
});

for (const [label, url, method] of [['ugrađena osnova', '/maps/westeros/edit', 'POST'], ['postojeća mapa', '/maps/moja-3/edit', 'PUT']]) {
  test(`${label}: naknadni unos ostaje nesačuvana izmjena`, async (t) => {
    const { server, view, act } = await openEditor(t, url);
    await act(() => view.draft.setDescription('prvo '));
    await act(() => { view.saving.save(); });
    assert.equal(server.writes[0].method, method);
    await act(() => view.draft.setDescription('prvo drugo'));
    await act(() => server.writes[0].succeed('moja-3'));
    assert.deepEqual([view.mapId, view.draft.description, view.draft.isDirty], ['moja-3', 'prvo drugo', true]);
    assert.match(view.saving.notice.text, /još nisu sačuvane/);
  });
}

test('neuspješan zahtjev: ostaju i poslati i naknadni unos, bez poruke o uspjehu i bez prelaska', async (t) => {
  const { win, server, view, act } = await openEditor(t, '/maps/moja-3/edit');
  await act(() => { view.saving.saveAsNew(); });
  await act(() => view.draft.setStartYear('1990'));
  await act(() => server.writes[0].fail());
  assert.deepEqual([win.location.pathname, view.draft.name, view.draft.startYear, view.draft.isDirty], ['/maps/moja-3/edit', 'Westeros', '1990', true]);
  assert.deepEqual([view.saving.notice.type, view.saving.hasSaveError, view.saving.isSaving], ['error', true, false]);
  await act(() => { view.saving.save(); });
  assert.deepEqual([server.writes[1].method, server.writes[1].path], ['PUT', '/api/maps/moja-3'], 'poslije greške se i dalje čuva otvorena mapa');
});

test('izlaz dok čuvanje traje: kasni odgovor ne vraća igrača u editor', async (t) => {
  const { win, server, view, act } = await openEditor(t, '/maps/new');
  await act(() => view.draft.setName('Prva'));
  await act(() => { view.saving.save(); });
  await act(() => win.history.go(-1));
  assert.equal(view.guard.isExitOpen, true);
  await act(() => view.guard.confirmExit());
  assert.equal(view.screen, 'katalog');
  await act(() => server.writes[0].succeed('moja-7'));
  assert.deepEqual([view.screen, win.location.pathname], ['katalog', '/maps']);
});

test('stranica koristi isti rad kao ključ editora, a u historiji ne ostaje stara kopija mape', () => {
  const page = readFileSync(new URL('pages/MapEditorPage.jsx', SRC), 'utf8');
  assert.match(page, /useMapEditorSession\(\)/);
  assert.match(page, /key={sessionKey} sessionKey={sessionKey}/);
  assert.match(page, /record\.map\?\.source === 'builtin' && record\.map\.id === mapId/);
  assert.doesNotMatch(readFileSync(new URL('hooks/useMapEditorSave.js', SRC), 'utf8'), /savedTemplate/);
});

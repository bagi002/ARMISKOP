import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount } from './frontendDomHarness.js';
import { PERKS, listBonusTexts } from '../../shared/government/index.js';
import { buildCabinetRows } from '../../frontend/src/utils/governmentDeskUi.js';

const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/${name}`, import.meta.url)));
const Government = load('components/government/StateGovernmentTab.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const h = React.createElement;
const state = { id: 2, name: 'Republika', playerId: 1 };
const engineer = (id, fullName, extra = {}) => ({ id, fullName, perkLabel: 'Organizator', level: 5, perkLevel: 5, perkMinistry: 'industry', ...extra });
const candidates = [engineer(21, 'Ana Savić'), engineer(22, 'Marko Pavlović'), engineer(23, 'Jelena Božić')];
const posts = [
  { post: 'premier', label: 'Premijer', isPremier: true, holder: engineer(10, 'Igor Jović') },
  { post: 'defense', label: 'Ministarstvo odbrane', holder: engineer(11, 'Petar Vukić') },
  { post: 'education', label: 'Ministarstvo obrazovanja', holder: null },
  { post: 'industry', label: 'Ministarstvo industrije', holder: engineer(13, 'Jovan Savić') },
  { post: 'infrastructure', label: 'Ministarstvo infrastrukture', holder: engineer(14, 'Marija Jokić') },
  { post: 'foreign', label: 'Ministarstvo spoljnih poslova', holder: engineer(15, 'Đuro Marić',
    { retirement: { warning: true, remainingTurns: 2, text: 'Penzioniše se za 2 poteza.' } }) },
  { post: 'finance', label: 'Ministarstvo finansija', holder: engineer(16, 'Danica Jović') },
  { post: 'interior', label: 'Ministarstvo unutrašnjih poslova', holder: engineer(17, 'Mira Đurić') }
];
const pendingDecisions = [
  { id: 1, post: 'finance', kind: 'budget', summary: 'Potvrdi obračun vlade', expiresTurn: 12 },
  { id: 2, post: 'industry', kind: 'other', summary: 'Rok ulaganja u pogon', expiresTurn: 10 }
];
const reports = [
  { key: 'industry.invest', label: 'Ulaganja', enabled: true, summary: 'Podrška fabrikama', params: {}, paramSpecs: [],
    lastReport: { turnNumber: 9, spent: 250, available: 800, actions: ['Potvrđeno ulaganje'], skipped: [] }, preview: { actions: ['Plan narednog poteza'] } }
];
const initial = { state, posts, candidates, rawPosts: [], pendingDecisions, canHaveGovernment: true, turnNumber: 10, managed: { education: true },
  reshuffle: { minimum: 2, nextTurn: 9, candidates }, bonusTexts: [], recentDecisions: [
    { id: 13, post: 'industry', kind: 'other', summary: 'Odluka prethodnog poteza', resolvedTurn: 9, status: 'confirmed' }
  ] };

async function openCabinet(t, player = 1, changes = {}) {
  const original = globalThis.fetch;
  const simulation = { id: 5, name: 'Partija', states: [state], players: [{ id: 1, name: 'Prvi' }, { id: 2, name: 'Drugi' }], mode: 'multiplayer' };
  let record = { ...initial, ...changes };
  let reject = true;
  const writes = [];
  localStorage.setItem('armiskop.multiplayer.seat.5', String(player));
  globalThis.fetch = async (address, request = {}) => {
    const path = new URL(address).pathname;
    let data = path.endsWith('/simulations/5') ? simulation : path.endsWith('/government') ? record
      : path.includes('/mandates/') ? { options: reports, changes: [], isMinisterPost: true, premierMayTune: true, premierTuneEnabled: false }
        : { players: simulation.players, proposals: [] };
    if (request.method === 'POST') {
      const body = JSON.parse(request.body);
      writes.push({ path, body });
      if (path.endsWith('/reshuffle') && reject) {
        reject = false;
        return new Response(JSON.stringify({ message: 'Rekonstrukcija nije dostupna u ovom potezu.' }), { status: 409 });
      }
      const assignments = body.assignments ?? [body];
      record = { ...record, posts: record.posts.map((office) => {
        const selected = assignments.find(({ post }) => post === office.post);
        return selected ? { ...office, holder: candidates.find(({ id }) => id === selected.engineerId) } : office;
      }) };
      data = record;
    }
    return new Response(JSON.stringify({ data }));
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: 5 }, h(Government, { desk: true, simulationId: 5, stateId: 2 })),
    { path: '/simulations/5/states/2?tab=government' });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem('armiskop.multiplayer.seat.5');
    globalThis.fetch = original;
  });
  return { view, writes };
}

const button = (root, label) => {
  const element = findButton(root, label);
  assert.ok(element, label);
  return element;
};
const selected = (view) => new URLSearchParams(view.location.search).get('cabinetPost');

test('registar daje prednost roku odluka, zatim penziji i praznom mjestu', () => {
  const rows = buildCabinetRows({ premier: null, ministers: [
    { key: 'education', vacant: true }, { key: 'finance' }, { key: 'industry' }, { key: 'foreign', retirement: { label: 'Penzija za 2' } }
  ] }, initial);
  assert.deepEqual(rows.map(({ key }) => key), ['industry', 'finance', 'foreign', 'education']);
});

test('izabran resor vodi u smjernice, izvještaj i istoriju, a prazno mjesto odmah u izbor', async (t) => {
  const { view, writes } = await openCabinet(t);
  const { container } = view;
  assert.deepEqual(container.querySelectorAll('[data-post]').slice(0, 3).map((row) => row.getAttribute('data-post')), ['industry', 'finance', 'foreign']);
  assert.match(container.querySelector('[data-post="foreign"]').textContent, /Penzija za 2/);
  await click(button(container, 'Smjernice'));
  assert.match(container.textContent, /Premijeru trenutno nije uključena opcija/);
  await click(button(container, 'Izvještaj'));
  assert.match(container.textContent, /Potvrđeno ulaganje.*Plan narednog poteza/);
  await click(button(container, 'Istorija'));
  assert.match(container.textContent, /Odluka prethodnog poteza/);

  const vacant = container.querySelector('[data-post="education"]').parentNode;
  await click(button(vacant, 'Imenuj'));
  const dialog = document.querySelector('[role="dialog"]');
  assert.match(dialog.textContent, /Kandidati · Ministarstvo obrazovanja/);
  await click(button(dialog.querySelector('.gov-candidate'), 'Imenuj'));
  assert.equal(selected(view), 'education');
  assert.equal(writes[0].body.post, 'education');
});

test('rekonstrukcija zadržava isti resor i nacrt pri odbijanju te šalje jednu skupnu potvrdu', async (t) => {
  const { view, writes } = await openCabinet(t);
  const { container } = view;
  await click(button(container, 'Rekonstrukcija'));
  await click(button(container, 'Rekonstruiši vladu'));
  for (const post of ['industry', 'finance']) {
    await click(container.querySelector(`[data-post="${post}"]`));
    const dialog = document.querySelector('[role="dialog"]');
    await click(button(dialog.querySelector('.gov-candidate'), 'Imenuj'));
  }
  assert.equal(selected(view), 'finance');
  await click(button(container, 'Rekonstruiši vladu'));
  assert.match(container.textContent, /nije dostupna u ovom potezu/);
  assert.equal(container.querySelector('.gov-reshuffle-changes').querySelectorAll('li').length, 2);
  await click(button(container, 'Rekonstruiši vladu'));
  assert.equal(selected(view), 'finance');
  assert.equal(writes.length, 2);
  assert.equal(writes[1].body.assignments.length, 2);
  assert.ok(new Set(writes[1].body.assignments.map(({ engineerId }) => engineerId)).size === 2);
});

test('Vlada samo za čitanje zadržava izvještaje i ne nudi izmjene kabineta', async (t) => {
  const { view } = await openCabinet(t, 2);
  const { container } = view;
  assert.ok(!findButton(container, 'Imenuj'));
  assert.ok(!findButton(container, 'Rekonstrukcija'));
  await click(button(container, 'Izvještaj'));
  assert.match(container.textContent, /Potvrđeno ulaganje/);
});

test('vlada čiji ministri daju bonuse ispisuje njihov tekst (#976)', async (t) => {
  const { view } = await openCabinet(t, 1, { bonusTexts: listBonusTexts({ [PERKS[0].effects[0].bonus]: 0.1 }) });
  const notes = view.container.querySelector('.ks-cabinet-notes');
  assert.match(notes.textContent, /Doprinosi kabineta/);
  assert.equal(notes.querySelector('li').textContent, listBonusTexts({ [PERKS[0].effects[0].bonus]: 0.1 })[0].text);
});

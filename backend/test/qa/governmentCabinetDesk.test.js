import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { PERKS, listBonusTexts } from '../../../shared/government/index.js';
import { buildCabinetRows } from '../../../frontend/src/utils/governmentDeskUi.js';
import { listMandateOptions } from '../../../shared/government/mandateRegistry.js';
import { buildTableDecisions, buildTableSeats, resolveWindowPost } from '../../../frontend/src/utils/governmentTableUi.js';
import { DIRECTIVE_BRIEFS, describeDirectiveWork, groupDirectives } from '../../../frontend/src/utils/mandateBriefUi.js';
await import('../helpers/frontendFakeDom.js');
document.oninput = null;
const { React, click, findButton, loadFrontendModule, mount } = await import('../helpers/frontendDomHarness.js');

const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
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
const treaty = { key: 'foreign.treaties', type: 'number', label: 'Trajanje', min: 8, max: 40, unit: 'poteza' };
const reports = [
  { key: 'foreign.treaties', label: 'Sporazumi', enabled: true, summary: 'Pun opis sporazuma', params: { duration: 16 }, paramSpecs: [{ ...treaty, key: 'duration' }],
    lastReport: { turnNumber: 9, spent: 250, available: 800, actions: ['Potvrđen sporazum'], skipped: [] }, preview: { actions: ['Plan narednog poteza'] } },
  { key: 'foreign.grants', label: 'Grantovi', enabled: false, summary: 'Pun opis grantova', params: {}, paramSpecs: [], lastReport: null, preview: null }
];
const initial = { state, posts, candidates, rawPosts: [], pendingDecisions, canHaveGovernment: true, turnNumber: 10, managed: { education: true },
  reshuffle: { minimum: 2, nextTurn: 9, candidates }, bonusTexts: [], recentDecisions: [
    { id: 13, post: 'industry', kind: 'other', summary: 'Odluka prethodnog poteza', resolvedTurn: 9, status: 'confirmed' }
  ] };

async function openCabinet(t, player = 1, changes = {}, search = '') {
  const original = globalThis.fetch;
  const simulation = { id: 5, name: 'Partija', states: [state], players: [{ id: 1, name: 'Prvi' }, { id: 2, name: 'Drugi' }], mode: 'multiplayer' };
  let record = { ...initial, ...changes };
  let reject = true;
  let mandate = { options: reports, changes: [], isMinisterPost: true, premierMayTune: true, premierTuneEnabled: false };
  const writes = [];
  localStorage.setItem('armiskop.multiplayer.seat.5', String(player));
  globalThis.fetch = async (address, request = {}) => {
    const path = new URL(address).pathname;
    let data = path.endsWith('/simulations/5') ? simulation : path.endsWith('/government') ? record
      : path.includes('/mandates/') ? mandate
        : { players: simulation.players, proposals: [] };
    if (request.method && request.method !== 'GET') {
      const body = JSON.parse(request.body);
      writes.push({ path, body });
      if (path.endsWith('/reshuffle') && reject) {
        reject = false;
        return new Response(JSON.stringify({ message: 'Rekonstrukcija nije dostupna u ovom potezu.' }), { status: 409 });
      }
      if (path.includes('/mandates/')) {
        const key = path.split('/').at(-1);
        mandate = { ...mandate, options: mandate.options.map((option) => (option.key === key ? { ...option, ...body } : option)) };
        return new Response(JSON.stringify({ data: mandate }));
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
  const view = await mount(h(MultiplayerProvider, { simulationId: 5 }, h(Government, { simulationId: 5, stateId: 2 })),
    { path: `/simulations/5/states/2?tab=government${search}` });
  const unmount = view.unmount;
  view.unmount = async () => { view.unmount = async () => {}; await unmount(); };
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
async function changeNumber(input, value) {
  await React.act(async () => {
    input.type = 'number';
    const previous = input.value;
    input.value = value;
    input._valueTracker?.setValue(previous);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function toggleSwitch(control) {
  await React.act(async () => {
    control.type = 'checkbox';
    control.checked = !control.hasAttribute('checked');
    control._valueTracker?.setValue(String(!control.checked));
    control.dispatchEvent(new Event('click', { bubbles: true }));
  });
}
const selected = (view) => new URLSearchParams(view.location.search).get('cabinetPost');

test('registar daje prednost roku odluka, zatim penziji i praznom mjestu', () => {
  const rows = buildCabinetRows({ premier: null, ministers: [
    { key: 'education', vacant: true }, { key: 'finance' }, { key: 'industry' }, { key: 'foreign', retirement: { label: 'Penzija za 2' } }
  ] }, initial);
  assert.deepEqual(rows.map(({ key }) => key), ['industry', 'finance', 'foreign', 'education']);
});

const seat = (view, post) => view.container.querySelector(`[data-post="${post}"]`);
const dialogs = () => document.querySelectorAll('[role="dialog"]');

test('mjesta idu ukrug od premijera, a svako ima jednu oznaku stanja i broj odluka', async (t) => {
  const seats = buildTableSeats({ premier: { key: 'premier', name: 'Igor Jović' }, ministers: [
    { key: 'education', vacant: true }, { key: 'finance', name: 'Danica', retirement: { label: 'Penzija za 2' } },
    { key: 'industry', name: 'Jovan', retirement: { label: 'Penzija za 3' } }, { key: 'foreign', name: 'Đuro' }
  ] }, initial, { foreign: { id: 1 } });
  assert.deepEqual(seats.map(({ key, mark, count }) => [key, mark.text, count]), [
    ['premier', 'Na dužnosti', 0], ['education', 'Vodi vršilac dužnosti', 0], ['finance', 'Penzija za 2', 1],
    ['industry', 'Odluka ističe ovaj potez', 1], ['foreign', 'Nacrt zamjene', 0]
  ]);
  const { view } = await openCabinet(t);
  assert.deepEqual(view.container.querySelectorAll('[data-post]').map((row) => row.getAttribute('data-post')), posts.map(({ post }) => post));
  assert.match(seat(view, 'foreign').textContent, /Spoljni poslovi.*Đuro Marić.*Penzija za 2/);
  assert.ok(!view.container.querySelector('[role="tab"]'), 'Vlada nema kartice');
});

test('odluke su u sredini stola po roku i vode u prozor svog ministra', async (t) => {
  assert.deepEqual(buildTableDecisions(initial).map(({ id, from, urgent }) => [id, from, urgent]), [[2, 'Industrija', true], [1, 'Finansije', false]]);
  const { view } = await openCabinet(t);
  const centre = view.container.querySelector('.ks-table-centre');
  assert.match(centre.textContent, /Odluke koje čekaju: 2.*Rok ulaganja u pogon.*rok ovaj potez.*Potvrdi obračun vlade.*rok potez 12/);
  await click(centre.querySelector('button'));
  assert.equal(selected(view), 'industry');
  const dialog = document.querySelector('[role="dialog"]');
  assert.match(dialog.textContent, /Ministarstvo industrije/);
  assert.match(dialog.querySelector('.ks-minister-decisions').textContent, /Rok ulaganja u pogon.*Prihvati/);
  assert.doesNotMatch(dialog.textContent, /Potvrdi obračun vlade/);
});

test('prozor ministra pokazuje učinak i plan, a zatvaranje vraća fokus na mjesto', async (t) => {
  const { view, writes } = await openCabinet(t);
  await click(seat(view, 'foreign'));
  const dialog = document.querySelector('[role="dialog"]');
  assert.match(dialog.textContent, /Sporazumi i pomoć.*Sporazumi i ultimatumi.*Potez 9: 1 radnja, 250 EUR · Sljedeći: 1 radnja/);
  assert.match(dialog.querySelector('.ks-directive-panel').textContent, /Potvrđen sporazum.*Plan narednog poteza.*Trajanje.*16 poteza/);
  assert.match(dialog.textContent, /Premijeru nije uključena smjernica/);
  await click(dialog.querySelector('[data-directive="foreign.grants"]'));
  assert.match(dialog.querySelector('.ks-directive-panel').textContent, /Smjernica je isključena i ne radi ništa/);
  await toggleSwitch(dialog.querySelector('.ks-directive-group').querySelectorAll('[role="switch"]')[1]);
  assert.deepEqual(writes.at(-1).body, { enabled: true });
  await click(button(dialog, 'ESC'));
  assert.equal(dialogs().length, 0);
  assert.equal(selected(view), null);
  assert.equal(document.activeElement.getAttribute('data-post'), 'foreign');
});

test('nesačuvana izmjena ostaje uz drugu smjernicu, a zatvaranje prvo pita', async (t) => {
  const { writes } = await openCabinet(t, 1, {}, '&cabinetPost=foreign&ministryView=mandate');
  const dialog = document.querySelector('[role="dialog"]');
  const input = () => dialog.querySelector('.ks-mandate-compare').querySelector('input');
  await changeNumber(input(), '50');
  assert.match(dialog.textContent, /Unesi vrijednost od 8 do 40/);
  assert.ok(button(dialog, 'Sačuvaj smjernicu').hasAttribute('disabled'));
  await changeNumber(input(), '20');
  await click(dialog.querySelector('[data-directive="foreign.grants"]'));
  assert.match(dialog.querySelector('[data-directive="foreign.treaties"]').textContent, /nije sačuvano/);
  await click(button(dialog, 'ESC'));
  assert.equal(dialogs().length, 2);
  await click(button(dialogs()[1], 'Nastavi uređivanje'));
  await click(dialog.querySelector('[data-directive="foreign.treaties"]'));
  assert.equal(String(input().value), '20');
  await click(button(dialog, 'Sačuvaj smjernicu'));
  assert.equal(writes.at(-1).body.params.duration, 20);
  assert.doesNotMatch(dialog.textContent, /nije sačuvano/);
  await click(button(dialog, 'ESC'));
  assert.equal(dialogs().length, 0, 'sačuvano se zatvara bez pitanja');
});

test('prazno mjesto odmah nudi kandidate bez prozora', async (t) => {
  const { view, writes } = await openCabinet(t);
  await click(button(seat(view, 'education').parentNode, 'Imenuj'));
  const dialog = document.querySelector('[role="dialog"]');
  assert.match(dialog.textContent, /Kandidati · Ministarstvo obrazovanja/);
  await click(button(dialog.querySelector('.gov-candidate'), 'Imenuj'));
  assert.equal(writes[0].body.post, 'education');
  assert.equal(dialogs().length, 0);
  assert.equal(document.activeElement.getAttribute('data-post'), 'education');
});

test('stare adrese vode na sto, prozor ili zamjenu ministara', async (t) => {
  const cabinet = { premier: { key: 'premier' }, ministers: [{ key: 'finance' }, { key: 'industry' }, { key: 'defense' }] };
  const resolve = (query) => resolveWindowPost(new URLSearchParams(query), cabinet, initial);
  assert.equal(resolve('ministryView=mandate'), 'industry', 'resor koji prvi traži igrača');
  assert.equal(resolve('cabinetPost=finance&ministryView=report'), 'finance');
  assert.equal(resolve('cabinetPost=defense&focusPost=defense'), null, 'povratak iz Odbrane ne otvara prozor');
  assert.equal(resolve('cabinetPost=nepoznato'), null);

  const history = await openCabinet(t, 1, {}, '&cabinetPost=industry&ministryView=history');
  assert.match(document.querySelector('.ks-minister-history').textContent, /Odluka prethodnog poteza/);
  assert.ok(document.querySelector('.ks-minister-history').hasAttribute('open'));
  await history.view.unmount();
  const swap = await openCabinet(t, 1, {}, '&cabinetView=reshuffle');
  assert.match(swap.view.container.querySelector('.ks-table-centre').textContent, /Klikni ministra kojeg mijenjaš/);
  assert.equal(swap.view.location.search, '?tab=government');
  await swap.view.unmount();
  const decisions = await openCabinet(t, 1, {}, '&cabinetView=decisions');
  assert.equal(document.activeElement.getAttribute('aria-label'), 'Odluke na čekanju');
  await decisions.view.unmount();
});

test('zamjena ministara se bira na stolu, čuva nacrt pri odbijanju i šalje jednu skupnu potvrdu', async (t) => {
  const { view, writes } = await openCabinet(t);
  const { container } = view;
  await click(button(container, 'Zamijeni ministre'));
  assert.ok(seat(view, 'premier').hasAttribute('disabled'));
  assert.ok(seat(view, 'education').hasAttribute('disabled'));
  for (const post of ['industry', 'finance']) {
    await click(seat(view, post));
    await click(button(document.querySelector('[role="dialog"]').querySelector('.gov-candidates').querySelector('.gov-candidate'), 'Imenuj'));
    assert.match(seat(view, post).textContent, /Nacrt zamjene/);
  }
  await click(button(container, 'Rekonstruiši vladu'));
  assert.match(container.textContent, /nije dostupna u ovom potezu/);
  assert.equal(container.querySelector('.gov-reshuffle-changes').querySelectorAll('li').length, 2);
  await click(button(container, 'Rekonstruiši vladu'));
  assert.equal(writes.length, 2);
  assert.equal(new Set(writes[1].body.assignments.map(({ engineerId }) => engineerId)).size, 2);
  assert.ok(findButton(container, 'Zamijeni ministre'));
});

test('Vlada samo za čitanje zadržava izvještaje i ne nudi izmjene kabineta', async (t) => {
  const { view } = await openCabinet(t, 2);
  assert.ok(!findButton(view.container, 'Imenuj'));
  assert.ok(!findButton(view.container, 'Zamijeni ministre'));
  await click(seat(view, 'foreign'));
  const dialog = document.querySelector('[role="dialog"]');
  assert.match(dialog.textContent, /Potvrđen sporazum/);
  assert.ok(!findButton(dialog, 'Sačuvaj smjernicu'));
  assert.ok(dialog.querySelector('.ks-directive-group').querySelector('input').hasAttribute('disabled'));
});

test('svaka smjernica vlade ima grupu, naziv i rečenicu', () => {
  for (const { post } of posts) {
    const options = listMandateOptions(post);
    options.forEach(({ key }) => assert.ok(DIRECTIVE_BRIEFS[key], key));
    assert.equal(groupDirectives(options).reduce((sum, { items }) => sum + items.length, 0), options.length);
  }
  const invest = { key: 'industry.invest', lastReport: null, preview: null };
  assert.deepEqual(describeDirectiveWork(invest, { actions: Array(22), spent: 0 }), { done: 'Još nije radila', planned: 'Sljedeći: 22 radnje' });
  assert.equal(describeDirectiveWork(invest, { actions: Array(12), spent: 0 }).planned, 'Sljedeći: 12 radnji');
  assert.equal(describeDirectiveWork(invest).planned, null);
});

test('vlada čiji ministri daju bonuse ispisuje njihov tekst (#976)', async (t) => {
  const { view } = await openCabinet(t, 1, { bonusTexts: listBonusTexts({ [PERKS[0].effects[0].bonus]: 0.1 }) });
  const notes = view.container.querySelector('.ks-cabinet-notes');
  assert.match(notes.textContent, /Vlada daje državi/);
  assert.equal(notes.querySelector('li').textContent, listBonusTexts({ [PERKS[0].effects[0].bonus]: 0.1 })[0].text);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, press, requireFrontend } from '../helpers/frontendDomHarness.js';

const load = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const Chronicle = load('pages/SimulationChroniclePage.jsx').default;
const Popup = load('components/chronicle/ChroniclePopup.jsx').default;
const { readChronicleMarker, writeChronicleMarker } = load('utils/chronicleUi.js');
const { Route, Routes, useNavigate } = requireFrontend('react-router-dom');
const h = React.createElement;
const root = '/simulations/645';
const archive = [
  { turnNumber: 8, month: 3, year: 1962, headline: 'Otvorena fabrika i povećana proizvodnja', matchingTitles: [] },
  { turnNumber: 7, month: 12, year: 1961, headline: 'Završeno proširenje industrijske mreže', matchingTitles: [] },
  { turnNumber: 6, month: 9, year: 1961, headline: 'Počela obnova radionica', matchingTitles: [] }
];
const storyBody = 'Izvještaj o napretku proizvodnje i promjenama u privredi. '.repeat(65);
const makeEdition = (turn) => {
  const item = archive.find(({ turnNumber }) => turnNumber === turn);
  return {
    ...item, stats: [],
    briefs: [{ key: 'brief-city', category: 'politics', title: 'Sporazum o obnovi grada',
      body: 'Dogovor predviđa obnovu stanice.', links: [{ kind: 'city', id: 1, label: 'Otvori grad' }] }],
    stories: [], editorial: null,
    lead: { key: `story-${turn}`, category: 'industry', title: item.headline, body: storyBody,
      links: [{ kind: 'city', id: 1, label: 'Otvori grad' }] }
  };
};

const waitForArchive = () => React.act(() => new Promise((resolve) => setTimeout(resolve, 295)));
function City() {
  const navigate = useNavigate();
  return h('button', { onClick: () => navigate(-1) }, 'Nazad pregledačem');
}
async function open(t, path) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const address = new URL(url);
    let data = { id: 645, states: [] };
    if (address.pathname.endsWith('/chronicle/editions')) {
      const year = address.searchParams.get('year');
      data = { editions: year ? archive.filter((edition) => edition.year === Number(year)) : archive };
    } else if (address.pathname.endsWith('/chronicle/editions/latest')) {
      data = makeEdition(8);
    } else if (/\/chronicle\/editions\/\d+$/.test(address.pathname)) {
      data = makeEdition(Number(address.pathname.split('/').at(-1)));
    }
    return new Response(JSON.stringify({ data }));
  };
  const routes = h(Routes, null,
    h(Route, { path: `${root}/turn`, element: h(Popup, { simulationId: 645 }) }),
    h(Route, { path: `${root}/cities/1`, element: h(City) }),
    h(Route, { path: '/simulations/:simulationId/chronicle', element: h(Chronicle) }));
  const view = await mount(routes, { path: root + path });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = originalFetch;
  });
  await waitForArchive();
  return view;
}

const currentRow = (view) => view.container.querySelector('.chronicle-timeline-item[aria-current="true"]');
const paper = (view) => view.container.querySelector('.paper-reader');
const sheet = (view) => view.container.querySelector('.paper-stage');
const shownPages = (view) => view.container.querySelector('output').textContent;
const query = (view) => new URLSearchParams(view.location.search);

test('tastatura bira starije izdanje i prelazi sa arhive u dugi članak i nazad', async (t) => {
  const view = await open(t, '/chronicle');
  assert.match(currentRow(view).textContent, /potez 8.*Otvoreno/);
  currentRow(view).focus();
  await press('End');
  assert.equal(query(view).get('turn'), '6');
  assertSameNode(document.activeElement, currentRow(view));
  assert.match(paper(view).textContent, /Počela obnova radionica/);
  assert.equal(shownPages(view), 'Strana 1 od 2');
  await click(findButton(view.container, 'Čitaj izdanje'));
  assertSameNode(document.activeElement, sheet(view));
  // Čitač otvoren sa tastature se i lista tastaturom; dugi članak se nastavlja na drugoj strani (REQ-SW-1379).
  await press('ArrowRight');
  assert.equal(shownPages(view), 'Strana 2 od 2');
  assert.match(paper(view).textContent, /Nastavci i dokumenti/);
  await click(findButton(view.container, 'Na izdanja'));
  assertSameNode(document.activeElement, currentRow(view));
  await press('Home');
  assert.equal(query(view).get('turn'), '8');
});

test('povratak iz članka zadržava filter i primjenjivo automatsko izdanje', async (t) => {
  const view = await open(t, '/chronicle?year=1961&autoTurn=6');
  assert.match(currentRow(view).textContent, /potez 6/);
  assert.match(view.container.querySelector('.ks-chronicle-filters-active').textContent, /Filteri su aktivni/);
  await click(paper(view).querySelector('a'));
  assert.equal(view.location.pathname, `${root}/cities/1`);
  await click(findButton(view.container, 'Nazad pregledačem'));
  await waitForArchive();
  assert.equal(query(view).get('year'), '1961');
  assert.equal(query(view).get('turn'), null);
  assert.match(currentRow(view).textContent, /potez 6/);
  await click(findButton(view.container, 'Očisti filtere'));
  await waitForArchive();
  assert.equal(query(view).get('year'), null);
  assert.match(currentRow(view).textContent, /potez 6/);
});

test('prozor poslije poteza vodi na tačno izdanje i potvrđuje čitanje', async (t) => {
  writeChronicleMarker(645, null, 7);
  t.after(() => localStorage.removeItem('armiskop.chronicle.read.645'));
  const view = await open(t, '/turn');
  await click(findButton(document.body, 'Arhiva hronike'));
  await waitForArchive();
  assert.equal(query(view).get('turn'), '8');
  assert.match(paper(view).textContent, /Otvorena fabrika i povećana proizvodnja/);
  assert.equal(readChronicleMarker(645, null), 8);
});

test('rubrika vodi na stranu sa kratkom vijesti, a puni prikaz se zatvara sa Esc', async (t) => {
  const view = await open(t, '/chronicle?turn=8');
  await click(findButton(view.container, 'Preko cijelog ekrana'));
  assert.ok(document.body.querySelector('.chronicle-modal').querySelector('.paper-stage'));
  await press('Escape');
  assert.ok(!document.body.querySelector('.chronicle-modal'));
  const tab = [...paper(view).querySelector('.paper-tabs').querySelectorAll('button')].find((button) => /Politika i UN/.test(button.textContent));
  await click(tab);
  const story = [...paper(view).querySelectorAll('.paper-story')].find((item) => /Sporazum o obnovi grada/.test(item.textContent));
  assert.match(story.textContent, /Dogovor predviđa obnovu stanice\./);
  await click(story.querySelector('a'));
  assert.equal(view.location.pathname, `${root}/cities/1`);
});

import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';
import { buildPlayDestinations, resolvePlayDeskLocation } from '../../../frontend/src/utils/playDeskNav.js';

// Registar i dosije kompanija na Komandnom stolu (REQ-SW-1389, #865).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Companies = load('pages/SimulationCompaniesPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { getModuleView, setModuleView } = load('utils/uiModules.js');
const { chronicleLinkTarget } = load('utils/chronicleUi.js');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;
const root = '/simulations/7';
const goals = { profit: 0.3, growth: 0.3, safety: 0.2, reliability: 0.1, innovation: 0.1 };
const company = (id, name, status, revenue4, operatingProfit4) => ({
  id, code: `C0${id}`, name, status, missionTitle: `Misija ${name}`, primaryCategory: 'tanks', secondaryCategory: 'armored_vehicles', weakestGoal: 'growth',
  goals, kpis: goals, goalScore: 0.8, onTimeRate: 0.95, cash: 1000 * id, capacityPoints: 100 * id, productCount: 1, focus: `Fokus ${name}`,
  techLevels: { tanks: 0.4, armored_vehicles: 0 }, shares: { tanks: 0.25 }, finance: { revenue4, operatingProfit4 }
});
const companies = [company(1, 'Atlas', 'healthy', 500, 50), company(2, 'Vektor', 'crisis', 900, -70), company(3, 'Orion', 'healthy', 200, 20)];
const timeline = { turn: 5, month: 3, year: 2001, isAnnualReview: true, turnMonths: 3 };
const industry = { companies, timeline, policy: { learningEnabled: true }, signals: { war: 0.2, budget: 0.05 }, categories: {} };
const detailOf = (id) => ({
  company: companies.find((entry) => entry.id === id), timeline, products: [], lines: [], contracts: [], negotiations: [],
  parameters: [], decisions: [{ actionType: 'BOARD_SUMMARY', turn: 5, reason: `Sjednica ${id}` }], buyers: []
});

async function open(t, path = '', { mode = 'multiplayer', data = industry, failDetail = false } = {}) {
  const fetch = globalThis.fetch;
  const requests = [];
  const state = { failDetail };
  localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  const players = [{ id: 1, name: 'Ana' }];
  const simulation = { id: 7, mode, name: 'Partija', states: [{ id: 1, name: 'Republika', playerId: 1 }], players, armies: [], turnNumber: 6 };
  globalThis.fetch = async (url) => {
    const address = new URL(url).pathname.slice(4);
    requests.push(address);
    const id = Number(address.match(/\/companies\/(\d+)$/)?.[1]);
    if (id && state.failDetail) return new Response(JSON.stringify({ message: 'Server ne odgovara' }), { status: 500 });
    const body = address === root ? simulation : address === `${root}/companies` ? data : id ? detailOf(id) : address.endsWith('/status') ? { players, proposals: [] } : {};
    return new Response(JSON.stringify({ data: body }));
  };
  const page = h(Companies);
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/companies/:companyId?/:section?', element: page }), h(Route, { path: '*', element: h('p', null, 'drugi ekran') }))),
  { path: `${root}/companies${path}` });
  t.after(async () => { await view.unmount(); localStorage.removeItem('armiskop.multiplayer.seat.7'); globalThis.fetch = fetch; });
  const rows = () => view.container.querySelectorAll('[data-row-key]').map((row) => row.getAttribute('data-row-key'));
  return { ...view, requests, state, rows, address: () => `${view.location.pathname}${view.location.search}`, dossier: () => view.container.querySelector('.ks-dossier') };
}

test('bez firme u adresi otvoren je dosije prve firme u registru', async (t) => {
  const { container, rows, dossier, requests, address } = await open(t);
  assert.deepEqual(rows(), ['2', '1', '3']);
  assert.match(container.querySelector('.ks-bar').textContent, /Samo pregled.*Kompanije3.*Ukupan novac6\.000 EUR.*Prihod · 4 poteza1\.600 EUR.*Dobit · 4 poteza0 EUR.*Za praćenje1/);
  assert.match(container.querySelector('.ks-company-signals').textContent, /5 \(03\/2001\) · godišnja revizija planova.*20% država u ratu.*Učenje agenatauključeno/);
  const text = dossier().textContent;
  assert.match(text, /Vektor.*Kriza.*Misija Vektor.*Tenkovi 40.*Tenkovi 25%.*Sjednica 2.*Profitabilnost.*Nema kupaca/);
  assert.match(text, /Fokus Vektor/, 'fokus koji nije u zapisniku ostaje vidljiv');
  assert.deepEqual(requests.filter((url) => url.includes('/companies')), [`${root}/companies`, `${root}/companies/2`]);
  assert.equal(address(), `${root}/companies`);
});

test('izbor firme i odjeljka stoji u putanji, a sortiranje i filteri ostaju', async (t) => {
  const { container, dossier, address, rows } = await open(t, '?status=healthy');
  assert.deepEqual(rows(), ['1', '3']);
  await click(container.querySelector('[data-row-key="3"]'));
  assert.equal(address(), `${root}/companies/3/overview?status=healthy`);
  assert.match(dossier().textContent, /Orion/);
  await click(findButton(dossier(), 'Proizvodi'));
  assert.equal(address(), `${root}/companies/3/products?status=healthy`);
  await click(findButton(container.querySelector('.ks-registry'), 'Kompanija'));
  assert.match(address(), /^\/simulations\/7\/companies\/3\/products\?status=healthy&order=name/);
  await click(findButton(container.querySelector('.ks-registry-filters'), 'Kriza'));
  assert.match(address(), /^\/simulations\/7\/companies\?status=crisis/, 'sakrivena firma više nije izabrana');
  assert.match(dossier().textContent, /Vektor/);
});

test('prazan rezultat nudi izlaz, a dosije ne prikazuje firmu van filtera', async (t) => {
  const { container, rows, dossier } = await open(t, '?q=xyz');
  assert.deepEqual(rows(), []);
  assert.match(dossier().textContent, /Nema izabrane kompanije/);
  await click(findButton(container, 'Prikaži sve'));
  assert.equal(rows().length, 3);
});

test('link iz Hronike otvara dosije kompanije, a greška ima ponovni pokušaj', async (t) => {
  assert.equal(chronicleLinkTarget(7, { kind: 'company', id: 3 }), `${root}/companies/3`);
  const { dossier, state, rows } = await open(t, '/3', { failDetail: true });
  assert.match(dossier().textContent, /Dosije nije učitan.*Server ne odgovara/);
  assert.equal(rows().length, 3, 'greška jedne firme ne sakriva registar');
  state.failDetail = false;
  await click(findButton(dossier(), 'Pokušaj ponovo'));
  assert.match(dossier().textContent, /Orion/);
});

test('igrač nema GM odjeljke ni kartice, a GM ih ima sve', async (t) => {
  const player = await open(t, '/1/agent');
  assert.deepEqual(player.dossier().querySelectorAll('[role="tab"]').map((tab) => tab.textContent), ['Pregled', 'Proizvodi0']);
  assert.match(player.dossier().textContent, /Strategija i pozicija/, 'nedozvoljen odjeljak vraća na pregled');
  assertSameNode(findButton(player.container, 'Statistika'), null);
  const gm = await open(t, '/1', { mode: 'gm' });
  assert.equal(gm.dossier().querySelectorAll('[role="tab"]').length, 8);
  await click(findButton(gm.container, 'Pravila tržišta'));
  assert.equal(gm.address(), `${root}/companies?view=policy`);
  assertSameNode(gm.dossier(), null);
  await click(findButton(gm.container, 'Registar'));
  assert.equal(gm.address(), `${root}/companies`);
});

test('Kompanije su u meniju Svijet, a postojeći prikaz ostaje dostupan', async (t) => {
  const item = buildPlayDestinations(7, 1).world.find(({ key }) => key === 'companies');
  assert.deepEqual([item.label, item.to], ['Kompanije', `${root}/companies`]);
  assert.deepEqual(resolvePlayDeskLocation(`${root}/companies/3/products`), { entry: 'world', destinationKey: 'companies' });
  const previous = getModuleView('companies');
  setModuleView('companies', 'postojeci');
  try {
    const { container } = await open(t);
    assertSameNode(container.querySelector('.ks-registry'), null);
    assert.match(container.textContent, /Registar kompanija/);
  } finally {
    await React.act(() => setModuleView('companies', previous));
  }
});

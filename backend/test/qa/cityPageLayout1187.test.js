import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// Issue #1187 (REQ-SW-1580..1583): stranica grada u karticama Pregled, Privreda, Nauka i Stanovništvo.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const CityPage = load('pages/SimulationCityPage.jsx').default;
const CityAssetLayout = load('components/city/CityAssetLayout.jsx').default;
const { resolveCityTab } = load('utils/cityTabsUi.js');
const { Route, Routes } = requireFrontend('react-router-dom');
const h = React.createElement;

const factory = (id, name, extra = {}) => ({
  id, name, level: 3, workers: 160, capacity: 200, baseCapacity: 200, staffingPercent: 80, profit: 650, plannedProfit: 800,
  progressPercent: 10, xp: 900, xpIntoLevel: 300, xpForNextLevel: 600, xpToNextLevel: 300, xpDecay: 10, xpPointCost: 300,
  dropsNextTurn: false, engineers: [], engineerEffects: {}, ...extra
});
const university = (id, name) => ({
  id, name, stateId: 1, profile: 'efficiency', level: 2, isClosed: false, upkeep: 5500, xp: 150, xpIntoLevel: 50,
  xpForNextLevel: 200, xpToNextLevel: 150, xpDecay: 2, progressPercent: 25, expectedGraduates: 0.4, activeGraduates: 3,
  expectedYearly: 4.8, startLevelRange: { min: 1, max: 2 }, skillWeights: { efficiency: 100 }, recentGraduates: [],
  nextLevelPreview: { level: 3, expectedGraduates: 0.5, startLevelRange: { min: 1, max: 3 }, upkeep: 7000 }
});

function record({ factories, universities = [], city = {} }) {
  return {
    city: {
      id: 9, name: 'Novi Grad', stateId: 1, stateName: 'Srbija', population: 16000, unemployed: 800, unemploymentPercent: 5,
      employed: 320, jobCapacity: 400, infrastructure: 142.9, infrastructureAttraction: 1.2, employmentAttraction: 0.9,
      projectedTaxIncome: 1000, projectedFactoryIncome: 1300, factoryXpDecay: 20, factories, factoryCount: factories.length,
      lastChange: 12, lastBirths: 30, lastDeaths: 10, lastMigration: -8, lastWorldMigration: -3, isOccupied: false, ...city
    },
    universities,
    nationalities: { total: 16000, homePercent: 100, entries: [{ nationalityId: 1, name: 'Srbi', population: 16000, percent: 100, isHome: true }] },
    birthScheme: { entries: [{ nationalityId: 1, name: 'Srbi', percent: 100 }], investors: { state: { name: 'Srbi', percent: 100 } }, maxPointsPerAction: 100 },
    costs: { factoryBuildCost: 50000, maxFactoryXpPerAction: 1000, maxInfrastructurePointsPerAction: 1000, infrastructurePointCost: 900 },
    universityCosts: { canBuild: true, buildCost: 150000, xpPointCost: 400, maxXpPerAction: 1000 },
    suggestedFactoryName: 'Fabrika 9', suggestedUniversityName: 'Univerzitet 9',
    stateBudget: 900000, stateBudgetPots: { industry: 400000, education: 300000, infrastructure: 200000 }
  };
}

const TWO = record({ factories: [factory(1, 'Sever'), factory(2, 'Jug')], universities: [university(4, 'Prvi'), university(5, 'Drugi')] });
const ONE = record({ factories: [factory(1, 'Sever')], universities: [university(4, 'Prvi')] });

async function open(t, query, data = TWO) {
  globalThis.fetch = async (url) => new Response(JSON.stringify({ data: String(url).includes('/cities/9') ? data : {} }), { headers: { 'Content-Type': 'application/json' } });
  const view = await mount(h(Routes, null, h(Route, { path: '/simulations/:simulationId/cities/:cityId', element: h(CityPage) })),
    { path: `/simulations/4/cities/9${query}` });
  t.after(() => view.unmount());
  for (let i = 0; i < 50 && !view.container.querySelector('.ks-city-tab-panel'); i += 1) {
    await React.act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); });
  }
  return view;
}

const text = (view) => view.container.querySelector('.ks-city-tab-panel').textContent;
const selectedTab = (view) => view.container.querySelectorAll('[role="tab"]').find((tab) => tab.getAttribute('aria-selected') === 'true').textContent;
const has = (content, list) => list.forEach((expected) => assert.ok(content.includes(expected), `nedostaje "${expected}"`));

test('stare adrese otvaraju karticu koja je preuzela sadržaj', () => {
  assert.equal(resolveCityTab('factories'), 'economy');
  assert.equal(resolveCityTab('universities'), 'science');
  assert.equal(resolveCityTab('infrastructure'), 'population');
  assert.equal(resolveCityTab(null), 'overview');
  assert.equal(resolveCityTab('nepoznato'), 'overview');
});

test('stara adresa sa izabranom stavkom otvara baš nju', async (t) => {
  const cases = [['?tab=factories&factory=2', 'Privreda', 'Fabrika Jug'], ['?tab=universities&university=5', 'Nauka', 'Drugi'],
    ['?tab=infrastructure', 'Stanovništvo', 'Infrastruktura']];
  for (const [query, tab, label] of cases) {
    const view = await open(t, query);
    assert.match(selectedTab(view), new RegExp(`^${tab}`));
    const labels = view.container.querySelector('.ks-city-tab-panel').querySelectorAll('article, section')
      .map((node) => node.getAttribute('aria-label') ?? '');
    assert.ok(labels.some((value) => value.includes(label)), `${query}: ${label} (${labels.join(', ')})`);
  }
});

test('Pregled: šta grad donosi, šta ne valja i šta se može uraditi, pa stanovništvo', async (t) => {
  const view = await open(t, '');
  has(text(view), ['Grad donosi', 'Prihod / potez', 'Porez', 'Fabrike', 'Diplomci', 'Održavanje univerziteta', 'Traži pažnju',
    'Fale radnici', 'Šta možeš sada', 'Upravljaj fabrikama', 'Nova fabrika', 'Upravljaj univerzitetima', 'Novi univerzitet',
    'Uloži u infrastrukturu', 'Uloži u udio rođenih', 'Stanovništvo', 'Stanovnika', 'Radna mjesta', 'Zaposleni', 'Slobodna mjesta']);
  // Nezaposlenost je samo u zaglavlju grada.
  assert.doesNotMatch(text(view), /Nezaposlenost/);
  assert.ok(view.container.querySelector('.ks-city-unemployment'));
  assert.equal(view.container.querySelectorAll('.ks-city-tab-panel .ui-button.variant-primary').length <= 1, true);
});

test('Privreda: spisak, detalj, gradnja, ulaganje, preimenovanje i pravila', async (t) => {
  const view = await open(t, '?tab=economy');
  has(text(view), ['Privreda grada', 'Prosječan nivo', 'Zaposleni', 'Gubitak XP / potez', '+ Nova fabrika', 'Sever', 'Jug', 'Ulaganje', 'Stanje',
    'Poslije ulaganja', 'Radnici / mjesta', 'Profit / potez', 'Zarada po radniku', 'Pad XP / potez', 'Cijena XP poena', 'Inženjeri', 'Kako rade fabrike']);
  assert.ok(view.container.querySelector('input[type="search"]'));
  assert.ok(view.container.querySelector('[aria-label="Preimenuj fabriku Sever"]'));
  assert.doesNotMatch(text(view), /Nezaposlenost|7 \/ 7|uskoro/i);
});

test('Nauka: univerzitet, usmjerenje, diplomci i pravila', async (t) => {
  const view = await open(t, '?tab=science');
  has(text(view), ['Nauka u gradu', 'Svi univerziteti', '+ Novi univerzitet', 'Aktivni diplomci', 'Ulaganje', 'Poslije ulaganja',
    'Usmjerenje diplomaca', 'Diplomci po potezu', 'Početni nivo inženjera', 'Održavanje po potezu', 'Pad XP / potez', 'Posljednji diplomci', 'Kako rade univerziteti']);
});

test('Stanovništvo: sastav, kretanje, udio rođenih i infrastruktura', async (t) => {
  const view = await open(t, '?tab=population');
  has(text(view), ['Nacionalnosti', 'Srbi', 'Kretanje u prethodnom potezu', 'Rođeni', 'Umrli', 'Svjetska selidba', 'Privlačnost za nove stanovnike',
    'svjetskom selidbom otišlo', 'Udio rođenih', 'Infrastruktura · nivo 142,9', 'Cijena jednog poena', 'Pad sljedećeg poteza', 'Kako radi infrastruktura?']);
});

test('kad je stavka samo jedna, spiska nema', async (t) => {
  for (const tab of ['economy', 'science']) {
    const view = await open(t, `?tab=${tab}`, ONE);
    const panel = view.container.querySelector('.ks-city-tab-panel');
    assert.equal(panel.querySelector('table'), null, tab);
    assert.equal(panel.querySelector('input[type="search"]'), null, tab);
    assert.ok(panel.querySelector('.asset-detail'), tab);
  }
  const view = await open(t, '?tab=economy', ONE);
  await click(findButton(view.container, '+ Nova fabrika'));
  assert.ok(view.container.querySelector('[aria-label="Ime nove fabrike"]'));
  await click(findButton(view.container, 'Nazad na: Sever'));
  assert.ok(view.container.querySelector('[aria-label="Fabrika Sever"]'));
});

test('grad bez fabrika i univerziteta nudi gradnju bez praznog spiska', async (t) => {
  const empty = record({ factories: [] });
  for (const [tab, field] of [['economy', 'Ime nove fabrike'], ['science', 'Ime novog univerziteta']]) {
    const view = await open(t, `?tab=${tab}`, empty);
    assert.equal(view.container.querySelector('table'), null);
    assert.ok(view.container.querySelector(`[aria-label="${field}"]`), field);
  }
});

test('filter po vrsti se vidi tek kad spisak ima dvije vrste', async (t) => {
  const kinds = [{ key: 'factory', label: 'Fabrike' }, { key: 'company', label: 'Razvojne kompanije' }];
  const item = (id, kind) => ({ id, name: `Stavka ${id}`, kind });
  for (const [items, visible] of [[[item(1, 'factory'), item(2, 'factory')], false], [[item(1, 'factory'), item(2, 'company')], true]]) {
    const view = await mount(h(CityAssetLayout, {
      title: 'Proba', items, kinds, searchLabel: 'Pretraži', detailLabel: 'Detalj', selected: { isNew: false, item: items[0], onSelect() {} },
      renderList: (list) => h('ul', null, list.map((entry) => h('li', { key: entry.id }, entry.name)))
    }, 'detalj'));
    t.after(() => view.unmount());
    const button = findButton(view.container, 'Razvojne kompanije');
    assert.equal(Boolean(button), visible);
    if (!button) continue;
    await click(button);
    assert.equal(view.container.querySelectorAll('li').length, 1);
  }
});

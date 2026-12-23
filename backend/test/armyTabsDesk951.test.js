import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from './frontendDomHarness.js';
import { GENERAL_OPTION_SPECS, defaultGeneralParams, resolveStyleOptions } from '../../shared/military/index.js';

// Pregled, Naoružanje, Nabavke i General u dosijeu vojske (REQ-SW-1371..1374, Issue-i #951, #916 i #930).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url)));
const Details = load('pages/SimulationArmyDetailsPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { buildArmyCalendar } = load('utils/armyProcurementUi.js');
const { buildSupplyBrief } = load('utils/armyBriefUi.js');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const groups = [
  { id: 9, type: 'unit', name: 'Rezerva', isDefault: true, parentGroupId: null, zone: 'reserve', tankCount: 1, totalWeaponCount: 1 },
  { id: 2, type: 'holding', name: '2. brigada', parentGroupId: null, zone: 'active' },
  { id: 21, type: 'unit', name: '21. bataljon', parentGroupId: 2, zone: 'active', fillRatio: 0.99, totalWeaponCount: 500, totalPersonnel: 500,
    capacity: [{ category: 'small_arms', current: 500, maximum: 500, missing: 0 }, { category: 'tanks', current: 10, maximum: 16, missing: 6 }, { category: 'pvo', current: 0, maximum: 2, missing: 2 }] }
];
const army = { id: 1, simulationId: 7, name: 'Vojska', stateId: 1, stateName: 'Republika', defaultGroupId: 9, groups, weaponStacks: [], hasMap: true };
const contract = (id, extra = {}) => ({
  id, productName: `Model ${id}`, category: 'pvo', companyName: 'Zenit', quantity: 4, status: 'active', signedTurn: 1, groupId: 9, totalValue: 900, paidTotal: 0, deliveredValue: 0,
  escrow: 0, retainedTotal: 0, refundedTotal: 0, penaltiesTotal: 0, allocationPending: false,
  batches: [{ id: 1, seq: 1, dueTurn: 6, quantity: 4, readyQuantity: 0, status: 'pending', lateTurns: 0, penaltyPaid: 0 }],
  installments: [{ id: 1, seq: 1, dueTurn: 7, amount: 900, status: 'due' }], ...extra
});
const contracts = [contract(11), contract(12, { status: 'completed', batches: [], installments: [] })];

async function open(t, query = '') {
  const fetch = globalThis.fetch;
  const sent = [];
  const players = [{ id: 1, name: 'Prvi' }];
  let options = GENERAL_OPTION_SPECS.map((spec) => ({ ...spec, enabled: false, params: defaultGeneralParams(spec.key), preview: { actions: ['Popuna 21. bataljona'], skipped: [], notes: [] }, reports: [] }));
  const general = () => ({ armyId: 1, armyName: 'Vojska', stateId: 1, post: 'general:1', mandateDriven: false, options, goals: [], sectors: [], budget: { balance: 5, spendable: 4 },
    choices: { states: [], cities: [], kinds: [] }, budgetRequest: { total: 1, mandatory: 1, fill: 0, growth: 0, fillLines: [], growthLines: [] } });
  localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  globalThis.fetch = async (url, request = {}) => {
    const { pathname } = new URL(url);
    const reply = (data) => new Response(JSON.stringify({ data }));
    if (pathname.endsWith('/mandates/general%3A1/options')) {
      const body = JSON.parse(request.body);
      sent.push(body);
      options = options.map((option) => ({ ...option, ...body.options.find(({ key }) => key === option.key) }));
      return reply({});
    }
    if (pathname.endsWith('/general')) return reply(general());
    if (pathname.endsWith('/contracts')) return reply(contracts);
    if (pathname.endsWith('/map')) return reply({ map: null, units: [] });
    if (pathname.endsWith('/armies/1')) return reply(army);
    if (pathname.endsWith('/simulations/7')) return reply({ id: 7, name: 'Partija', turnNumber: 5, startYear: 1950, currentYear: 1951, currentMonth: 1, states: [{ id: 1, name: 'Republika', playerId: 1 }], players, mode: 'single_player', armies: [] });
    return reply(pathname.endsWith('/status') ? { players, proposals: [] } : []);
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/armies/:armyId', element: h(Details) }))), { path: `/simulations/7/armies/1${query}` });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem('armiskop.multiplayer.seat.7');
    globalThis.fetch = fetch;
  });
  return { view, container: view.container, sent };
}

test('stil generala prvo pokazuje izmjene, a čuva se tek potvrdom i jednim zahtjevom', async (t) => {
  const { container, sent } = await open(t, '?view=general');
  const styles = () => container.querySelector('.ks-general-styles');
  assert.match(styles().textContent, /Stil: Isključen.*Štedljivo.*Uravnoteženo.*Borbeno/);
  assert.equal(container.querySelector('.ks-general-options').querySelectorAll('li').length, 8);
  const choose = (label) => click([...styles().querySelectorAll('button')].find(({ textContent }) => textContent.startsWith(label)));

  await choose('Borbeno');
  assert.equal(sent.length, 0);
  assert.match(container.querySelector('.ks-general-changes').textContent, /Kretanje i borba.*isključeno.*uključeno.*Nadmoć za napad1,51,2/);
  await click(findButton(container, 'Odustani'));
  assertSameNode(container.querySelector('.ks-general-changes'), null);

  await choose('Borbeno');
  await click(findButton(container, 'Primijeni „Borbeno“'));
  assert.deepEqual(sent, [{ options: resolveStyleOptions('combat') }]);
  assert.match(styles().textContent, /Stil: Borbeno/);
  await click(findButton(container, 'Isključi sve'));
  await click(findButton(container, 'Isključi sve opcije'));
  assert.ok(sent.at(-1).options.every(({ enabled, params }) => enabled === false && params === undefined));
  assert.match(styles().textContent, /Stil: Isključen/);
});

test('izabrana opcija generala ima plan, prošli potez i parametre', async (t) => {
  const { container } = await open(t, '?view=general');
  await click([...container.querySelector('.ks-general-options').querySelectorAll('button')].find(({ textContent }) => textContent.startsWith('Regrutacija')));
  const detail = container.querySelector('.ks-general-detail').textContent;
  assert.match(detail, /Regrutacija.*Isključeno.*Popuna 21\. bataljona.*Prošli potez.*Parametri.*Najmanje pušaka u Rezervi/);
});

test('Nabavke pokazuju ugovore i naredne poteze; isporuka otvara svoj ugovor sa radnjama', async (t) => {
  const { container, view } = await open(t, '?view=procurement');
  assert.match(container.querySelector('.ks-contract-facts').textContent, /Aktivni ugovori1Na putu4 komPreostale rate900 EUR/);
  const calendar = container.querySelector('.ks-contract-calendar');
  assert.match(calendar.textContent, /za 1 potez.*4 × Model 11.*za 2 poteza.*900 EUR/);
  await click(calendar.querySelector('td').parentNode.parentNode.querySelector('button'));
  assert.equal(new URLSearchParams(view.location.search).get('contract'), '11');
  const detail = () => container.querySelector('.army-procurement-detail');
  assert.match(detail().textContent, /Ugovor #11/);
  for (const label of ['Uplati sljedeću ratu', 'Uplati sve rate', 'Potpiši aneks', 'Otkaži ostatak']) assert.ok(findButton(detail(), label), label);
  await click(findButton(detail(), 'Zatvori'));
  assert.equal(detail(), null);
  await click([...container.querySelector('.ks-contract-register').querySelectorAll('button')].find(({ textContent }) => textContent.startsWith('Završeni')));
  assert.match(container.querySelector('.ks-contract-register').querySelector('tbody').textContent, /Model 12/);
});

test('Šta mi fali nudi narudžbu stvarnog manjka za ovu vojsku i kategoriju', async (t) => {
  const { container } = await open(t);
  const card = container.querySelector('.ks-brief-shortage');
  const row = (name) => [...card.querySelector('tbody').querySelectorAll('tr')].find(({ textContent }) => textContent.startsWith(name));
  assert.match(row('Tenkovi').textContent, /5Naruči 5 tenkova$/);
  assert.match(row('Tenkovi').getAttribute('title'), /jedinica sa manjkom: 1\)\. Rezerva pokriva 1/);
  assert.match(row('PVO').textContent, /pokrivenoveć naručeno$/, 'manjak PVO pokriva ugovor na putu');
  const link = new URL(findButton(card, 'Naruči 5 tenkova').getAttribute('href'), 'http://x');
  assert.equal(link.pathname, '/simulations/7/market');
  assert.deepEqual([link.searchParams.get('army'), link.searchParams.get('category')], ['1', 'tanks']);
  assert.match(container.querySelector('.army-banner-fill').textContent, /98%|99%/);
});

test('stavke manjka su poredane od najveće, a pokrivene posljednje; kalendar sabira zaostalo u tekući potez', () => {
  const row = (value, toBuy) => ({ value, label: value, missing: toBuy || 3, toBuy, unitCount: 2, fromReserve: 0, arriving: toBuy ? 0 : 3 });
  assert.deepEqual(buildSupplyBrief([], [row('tanks', 2), row('aircraft', 0), row('small_arms', 21)]).short.map(({ value, action }) => [value, action]),
    [['small_arms', 'order'], ['tanks', 'order'], ['aircraft', 'incoming']]);
  const late = contract(13, { batches: [{ dueTurn: 3, quantity: 2, status: 'ready' }, { dueTurn: 40, quantity: 5, status: 'pending' }], installments: [{ dueTurn: 2, amount: 10, status: 'due' }] });
  const { turns, later } = buildArmyCalendar([late], 5);
  assert.equal(turns.length, 8);
  assert.deepEqual(turns[0], { turn: 5, amount: 10, deliveries: [{ contractId: 13, productName: 'Model 13', quantity: 2, isLate: true }] });
  assert.deepEqual(later, { amount: 0, units: 5 });
});

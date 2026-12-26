import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Market = load('pages/SimulationMarketPage.jsx').default;
const Army = load('pages/SimulationArmyDetailsPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { Link, Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const timeline = { turn: 5, year: 1950, month: 4 };
const buyers = [{ id: 1, name: 'Republika', playerId: 1, isConfederation: true }, { id: 2, name: 'Kraljevina', playerId: 2 }];
const players = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Marko' }];
const armies = [
  { id: 11, stateId: 1, name: 'Prva vojska', stateName: buyers[0].name, groups: [], weaponStacks: [] },
  { id: 12, stateId: 1, name: 'Druga vojska', stateName: buyers[0].name, groups: [], weaponStacks: [] }
];
const artworkData = { companyName: 'Zavod', companyId: 10, family: 'Model', category: 'tanks', attack: 15, defense: 20, health: 10, combatPoints: 12 };
const offer = (id, name, extra) => ({
  ...artworkData, id, name, freeStock: 16, stockPrice: 225, price: 250, maxOrderQuantity: 30,
  canProduce: true, valueForMoney: 110 - id, leadTimeTurns: 3, ...extra
});
const sample = [
  offer(1, 'Artikl spreman', {}),
  offer(2, 'Artikl povučen', { unavailableReason: 'Nema robe i proizvodnja je obustavljena.', freeStock: 0, canProduce: false }),
  offer(3, 'Artikl iznad kase', { freeStock: 0, price: 5500 }),
  ...Array.from({ length: 20 }, (_, index) => offer(index + 4, `Dodatni artikl ${index}`, {}))
];
const tender = { id: 43, contractId: 55, armyId: 11, armyName: 'Prva vojska', stateId: 1, stateName: 'Republika',
  category: 'tanks', createdTurn: 5, deadlineTurn: 8, quantity: 12, status: 'awarded', bids: [] };
const contract = { id: 55, productName: 'Artikl spreman', companyName: 'Zavod', status: 'active', category: 'tanks',
  armyId: 11, stateId: 1, quantity: 12, signedTurn: 5, totalValue: 3000, paidTotal: 1000, batches: [], installments: [] };
const variant = { id: 1, label: 'Manja serija', reason: 'Raspoloživa količina', totalValue: 2100, payNow: 1700,
  quantity: 12, requestedQuantity: 12, firstDeliveryTurn: 5, lastDeliveryTurn: 7, batches: [], payments: [] };
const negotiation = { id: 61, stateId: 1, stateName: 'Republika', armyId: 11, origin: 'request', status: 'offered',
  productName: 'Artikl spreman', companyName: 'Zavod', quantity: 12, category: 'tanks', round: 1, expiresTurn: 7, createdTurn: 5,
  variants: [variant] };

async function open(t, path, { mode = 'gm', Shell = null } = {}) {
  const previous = globalThis.fetch;
  const requests = [];
  const mutations = [];
  let releaseBuyer;
  const holdBuyer = new Promise((resolve) => { releaseBuyer = resolve; });
  localStorage.setItem('armiskop.multiplayer.seat.9', '1');
  const record = { id: 9, name: 'Partija', mode, states: buyers, players, armies, turnNumber: 5, currentYear: 1950, currentMonth: 4 };
  globalThis.fetch = async (url, options = {}) => {
    const address = new URL(url);
    requests.push(address);
    const id = Number(address.searchParams.get('stateId'));
    const pathname = address.pathname.slice(4);
    if (options.method === 'POST') {
      const body = JSON.parse(options.body);
      mutations.push({ pathname, body });
      const data = pathname.endsWith('/negotiations') ? { ...negotiation, armyId: body.armyId }
        : pathname.endsWith('/sign') ? { ...contract, armyId: 12 }
          : { ...tender, armyId: body.armyId, category: body.category, status: 'open', contractId: null };
      return new Response(JSON.stringify({ data }));
    }
    if (id === 2 && pathname.endsWith('/market/offers') && !Shell) await holdBuyer;
    const data = pathname === '/simulations/9' ? record : pathname.endsWith('/market/offers')
      ? { timeline, buyers, companies: [{ id: 10, name: 'Zavod' }], buyer: id ? { ...buyers[id - 1], budget: id === 1 ? 1500 : 7200 } : null,
        offers: id === 2 ? [offer(11, 'Ponuda za drugog kupca', {})] : sample }
      : pathname.endsWith('/market/overview') ? { timeline, withdrawn: [] }
        : pathname.endsWith('/contracts') ? [contract]
          : pathname.endsWith('/tenders') ? [tender] : pathname.endsWith('/negotiations') ? [negotiation]
            : pathname.endsWith('/armies/11') ? armies[0]
              : pathname.endsWith('/armies/12') ? armies[1]
              : pathname.endsWith('/status') ? { players, proposals: [] }
                : pathname.endsWith('/finances') ? { state: { ...buyers[0], budget: 1500 }, simulation: record, incomeForecast: { total: 200 }, obligations: { total: 20 } } : [];
    return new Response(JSON.stringify({ data }));
  };
  const routes = h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/market', element: h(Market) }),
    h(Route, { path: '/simulations/:simulationId/armies/:armyId', element: h(Army) }));
  const page = Shell ? h(Shell, { simulationId: 9 }, routes) : h(React.Fragment, null,
    h(Link, { to: '/simulations/9/market?state=2&offer=1' }, 'Drugi kupac'), routes);
  const view = await mount(h(MultiplayerProvider, { simulationId: 9 }, page), { path });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem('armiskop.multiplayer.seat.9');
    globalThis.fetch = previous;
  });
  return Object.assign(view, { requests, mutations, releaseBuyer });
}

test('dostupna, nedostupna i ponuda iznad kase pokazuju cijenu, rok i pravo na zahtjev', async (t) => {
  const { container } = await open(t, '/simulations/9/market?state=1&sort=price_asc');
  const detail = container.querySelector('.ks-market-detail');
  assert.match(container.querySelector('.ks-bar-facts').textContent, /1\.500 EUR/);
  await click(container.querySelector('[data-offer-id="1"]'));
  assert.match(detail.textContent, /Artikl spreman.*225 EUR.*Pri potpisu/);
  assert.equal(findButton(detail, 'Zatraži ponudu').hasAttribute('disabled'), false);
  await click(container.querySelector('[data-offer-id="2"]'));
  assert.match(detail.textContent, /Nedostupno.*proizvodnja je obustavljena/);
  assert.equal(findButton(detail, 'Zatraži ponudu').hasAttribute('disabled'), true);
  await click(container.querySelector('[data-offer-id="3"]'));
  assert.match(detail.textContent, /Iznad kase.*5\.500 EUR.*3 pot\./);
  assert.match(detail.textContent, /Uplata pri potpisu zavisi/);
});

test('kupac, kasa i ponude prelaze zajedno, a strani state parametar ne traži njegovu kasu', async (t) => {
  await t.test('promjena za GM', async (t) => {
    const view = await open(t, '/simulations/9/market?state=1&offer=1');
    await click(findButton(view.container, 'Drugi kupac'));
    assert.doesNotMatch(view.container.textContent, /Artikl spreman|1\.500 EUR/);
    assert.match(view.container.textContent, /Učitavanje podataka kupca/);
    await React.act(async () => view.releaseBuyer());
    assert.match(view.container.textContent, /Ponuda za drugog kupca/);
    assert.match(view.container.textContent, /7\.200 EUR/);
  });
  await t.test('tuđi kupac u MP-u', async (t) => {
    const { container, requests } = await open(t, '/simulations/9/market?state=2', { mode: 'multiplayer' });
    assert.equal(requests.some((url) => url.searchParams.get('stateId') === '2'), false);
    const requestOffer = findButton(container.querySelector('.ks-market-detail'), 'Zatraži ponudu');
    assert.ok(requestOffer?.hasAttribute('disabled'));
  });
});

test('otvaranje ugovora iz tendera i povratak čuvaju kupca, zatvorene tendere i izabrani tender', async (t) => {
  const path = '/simulations/9/market?state=1&tab=tenders&tenderScope=closed&tender=43';
  const { container } = await open(t, path);
  await click(findButton(container, 'Otvori nabavke vojske'));
  const detail = container.querySelector('.army-procurement-detail');
  assert.match(detail.textContent, /Ugovor #55.*Aktivan.*3\.000 EUR/);
  const back = findButton(container, 'Nazad na nabavku');
  assert.equal(back.getAttribute('href'), path);
  await click(back);
  assert.match(container.querySelector('.tender-card').textContent, /Tender #43/);
});

test('pregovor prikazuje isti iznos varijante i upozorenje za iznos pri potpisu', async (t) => {
  const { container } = await open(t, '/simulations/9/market?state=1&tab=negotiations');
  assert.match(container.textContent, /2\.100 EUR/);
  const detail = container.querySelector('.ks-progress-detail');
  assert.match(detail.textContent, /2\.100 EUR.*Plaća se odmah1\.700 EUR/);
  assert.match(detail.textContent, /Za uplatu odmah fali 200 EUR: u kasi je 1\.500 EUR/);
});

test('Market bez state parametra bira konfederaciju i kupuje za vojsku iz URL-a', async (t) => {
  const view = await open(t, '/simulations/9/market?offer=1&army=12', { mode: 'multiplayer' });
  const { container, mutations } = view;
  assert.equal(new URLSearchParams(view.location.search).get('state'), '1');
  await click(findButton(container.querySelector('.ks-market-detail'), 'Zatraži ponudu'));
  let dialog = document.body.querySelector('[role="dialog"]');
  assert.match(dialog.textContent, /Druga vojska.*Orijentaciona vrijednost.*225 EUR/);
  await React.act(async () => {
    dialog.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  assert.deepEqual(mutations[0], { pathname: '/simulations/9/negotiations', body: {
    productId: 1, quantity: 1, stateId: 1, armyId: 12, desired: {}
  } });
  dialog = document.body.querySelector('[role="dialog"]');
  assert.match(dialog.textContent, /Pregovor o ugovoru.*Artikl spreman.*Krug 1 od 3/);
});

test('dosije vojske otvara Market za tu vojsku, a artikal priprema tender u istoj kategoriji', async (t) => {
  const path = '/simulations/9/armies/12?view=weapons';
  const view = await open(t, path, { mode: 'multiplayer' });
  const { container, mutations } = view;
  const order = findButton(container, 'Naruči naoružanje');
  assert.match(order.getAttribute('href') ?? order.nodeName, /^\/simulations\/9\/market/);
  await click(order);
  assert.equal(view.location.pathname, '/simulations/9/market');
  assert.equal(new URLSearchParams(view.location.search).get('army'), '12');
  assert.equal(findButton(container, 'Nazad u dosije vojske').getAttribute('href'), path);
  await click(container.querySelector('[data-offer-id="1"]'));
  await click(findButton(container.querySelector('.ks-market-detail'), 'Tender za ovu kategoriju'));
  const form = container.querySelector('[id="market-tender-form"]').querySelector('form');
  await React.act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  assert.equal(mutations[0].pathname, '/simulations/9/tenders');
  assert.equal(mutations[0].body.armyId, 12);
  assert.equal(mutations[0].body.category, 'tanks');
  assert.equal(new URLSearchParams(view.location.search).has('newTender'), false);
});

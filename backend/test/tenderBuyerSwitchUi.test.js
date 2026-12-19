import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { React, assertSameNode, click, findButton, holdFetch, loadFrontendModule, mount } from './frontendDomHarness.js';

// Issue #576 (REQ-SW-1203): podaci, forma i radnje marketa pripadaju kupcu za kojeg su nastali.
Object.defineProperty(HTMLElement.prototype, 'options', { configurable: true, get() { return this.querySelectorAll('option'); } });

const source = (rel) => fileURLToPath(new URL(`../../frontend/src/${rel}`, import.meta.url));
const { Link, Route, Routes } = createRequire(new URL('../../frontend/package.json', import.meta.url))('react-router-dom');
const MarketPage = loadFrontendModule(source('pages/SimulationMarketPage.jsx')).default;
const { ConfirmProvider, ToastProvider } = loadFrontendModule(source('components/ui/index.js'));
const h = React.createElement;

const timeline = { turn: 5, year: 2000, month: 1 };
const BUYERS = [{ id: 1, name: 'Alfa' }, { id: 2, name: 'Beta' }];
const ARMIES = [{ id: 11, stateId: 1, name: 'Vojska Alfe' }, { id: 22, stateId: 2, name: 'Vojska Bete' }];
const tender = (id, stateId) => ({ id, stateId, armyId: stateId * 11, armyName: `Vojska ${stateId}`, status: 'open', category: 'aircraft', quantity: 10, bids: [], createdTurn: 5 });
const offers = (id) => ({ timeline, buyers: BUYERS, companies: [], offers: [], buyer: { id, name: BUYERS[id - 1].name, budget: id * 1000, obligations: [], overdue: 0, obligationsTotal: 0 } });

async function openMarket(tab = 'tenders') {
  const respond = holdFetch();
  const answer = (method, suffix, data, status) => respond(method, suffix, status ? data : { data }, status);
  const links = BUYERS.map(({ id }) => h(Link, { key: id, to: `/simulations/9/market?state=${id}&tab=${tab}` }, `kupac-${id}`));
  const view = await mount(
    h(ToastProvider, null, h(ConfirmProvider, null, links, h(Routes, null, h(Route, { path: '/simulations/:simulationId/market', element: h(MarketPage) })))),
    { path: `/simulations/9/market?state=1&tab=${tab}` }
  );
  const answerMarket = async (id) => {
    await answer('GET', `/market/offers?stateId=${id}`, offers(id));
    await answer('GET', `/negotiations?stateId=${id}`, []);
    await answer('GET', `/market/overview?stateId=${id}`, { timeline, withdrawn: [] });
  };
  await answer('GET', '/simulations/9', { id: 9, name: 'Test', armies: ARMIES });
  await answerMarket(1);
  return {
    view, answer, answerMarket, text: () => view.container.textContent,
    chooseBuyer: (id) => click(findButton(view.container, `kupac-${id}`)),
    answerTenders: (id, list) => answer('GET', `/tenders?stateId=${id}`, list)
  };
}

test('sporo osvježavanje: tenderi prethodnog kupca se ne vide pod novim', async () => {
  const market = await openMarket();
  await market.answerTenders(1, [tender(101, 1)]);
  assert.match(market.text(), /#101/);
  await market.chooseBuyer(2);
  assert.doesNotMatch(market.text(), /#101/);
  assert.match(market.text(), /Učitavanje tendera…/);
  await market.answerTenders(2, [tender(202, 2)]);
  assert.match(market.text(), /#202/);
  await market.view.unmount();
});

test('obrnut redoslijed odgovora i povratak na prvog kupca', async () => {
  const market = await openMarket();
  await market.chooseBuyer(2);
  await market.answerTenders(2, [tender(202, 2)]);
  await market.answerTenders(1, [tender(101, 1)]);
  assert.match(market.text(), /#202/);
  assert.doesNotMatch(market.text(), /#101/);
  await market.chooseBuyer(1);
  assert.doesNotMatch(market.text(), /#202/);
  await market.answerTenders(1, [tender(103, 1)]);
  assert.match(market.text(), /#103/);
  await market.view.unmount();
});

test('otvorena forma, nacrt i vojska ne prelaze na novog kupca', async () => {
  const market = await openMarket();
  await market.answerTenders(1, []);
  await click(findButton(market.view.container, 'Raspiši tender'));
  assert.ok(Boolean(market.view.container.querySelector('form')));
  await market.chooseBuyer(2);
  assertSameNode(market.view.container.querySelector('form'), null);
  await market.answerTenders(2, []);
  await click(findButton(market.view.container, 'Raspiši tender'));
  const form = market.view.container.querySelector('form');
  assert.match(form.textContent, /Vojska Bete/);
  assert.doesNotMatch(form.textContent, /Vojska Alfe/);
  await market.view.unmount();
});

test('ishod raspisivanja za prethodnog kupca ne dira formu novog, a povratak ga vidi', async () => {
  const market = await openMarket();
  await market.answerTenders(1, []);
  await click(findButton(market.view.container, 'Raspiši tender'));
  await React.act(async () => market.view.container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await market.chooseBuyer(2);
  await market.answerTenders(2, []);
  await click(findButton(market.view.container, 'Raspiši tender'));
  await market.answer('POST', '/tenders', { message: 'Kasa je prazna.' }, 400);
  assert.ok(Boolean(market.view.container.querySelector('form')), 'forma kupca Beta ostaje otvorena');
  assert.doesNotMatch(market.text(), /Kasa je prazna|Kompanije pripremaju ponude/);
  await market.chooseBuyer(1);
  await market.answerTenders(1, []);
  await click(findButton(market.view.container, 'Raspiši tender'));
  assert.match(market.text(), /Kasa je prazna/);
  await market.view.unmount();
});

test('ponude i pregovori: zaglavlje i podaci prate kupca i kad odgovori stignu obrnuto', async () => {
  const market = await openMarket('offers');
  assert.ok(Boolean(market.view.container.querySelector('[aria-label="Kupac: Alfa"]')));
  await market.chooseBuyer(2);
  assertSameNode(market.view.container.querySelector('[aria-label="Kupac: Alfa"]'), null);
  assert.match(market.text(), /Učitavanje marketa za izabranog kupca…/);
  assert.match(market.view.container.querySelector('select').textContent, /Alfa.*Beta/, 'izbor kupca ostaje dostupan');
  await market.chooseBuyer(1);
  await market.answerMarket(1);
  await market.answerMarket(2);
  assert.ok(Boolean(market.view.container.querySelector('[aria-label="Kupac: Alfa"]')));
  assertSameNode(market.view.container.querySelector('[aria-label="Kupac: Beta"]'), null);
  await market.view.unmount();
});

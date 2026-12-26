import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const Economy = loadFrontendModule(src('components/state/StateEconomyTab.jsx')).default;
const useStateFinances = loadFrontendModule(src('hooks/useStateFinances.js')).default;
const { resolveDeskSettlement } = loadFrontendModule(src('utils/stateSettlementDeskUi.js'));
const { resolveSettlement, resolveEconomyViews } = loadFrontendModule(src('utils/stateEconomyViewUi.js'));
const h = React.createElement;
const state = { id: 3, name: 'Riječna republika', budget: 100 };
const simulation = { turnNumber: 9, currentMonth: 3, currentYear: 1960 };
const prior = { turnNumber: 8, month: 2, year: 1960, hasData: true, total: 70, groups: [], categories: [], actions: [] };
const year = { year: 1960, hasData: true, isInProgress: true, total: 50, groups: [], turns: [], turnCount: 1, turnsInYear: 12 };
const fixture = {
  state, simulation,
  incomeForecast: { total: 50, items: [{ key: 'city_tax', label: 'Porez gradova', amount: 50, detail: 'Porez stanovništva', isEstimate: true }] },
  obligations: { total: 200, items: [
    { key: 'army_upkeep', label: 'Održavanje vojske', amount: 40, detail: 'Održavanje opreme' },
    { key: 'imf_loan_repayment', label: 'Rata MMF kredita', amount: 160, detail: 'Rata aktivnog MMF kredita' }
  ] },
  expenses: { last: prior }, incomes: { last: { ...prior, total: 90 } }, years: { income: [year], expense: [year] },
  budgets: { expectedIncome: 50, categories: [{ key: 'military', label: 'Vojska', share: 100, balance: 100, mandatory: 40 }] }
};
const props = { desk: true, stateId: 3, simulationId: 4, state, simulation };
const finances = (record, error = '') => ({ record, error, reload() {} });

test('obračun koristi postojeću računicu za manjak, pokriće i suficit', () => {
  for (const budget of [100, 150, 151, 90000000]) {
    const record = { ...fixture, state: { ...state, budget } };
    const { balance, ...settlement } = resolveDeskSettlement(record);
    assert.deepEqual(settlement, resolveSettlement(record));
    assert.equal(balance, -150);
  }
  assert.deepEqual(resolveDeskSettlement({ ...fixture, incomeForecast: null }), {
    budget: 100, inflow: null, outflow: 200, balance: null, after: null
  });
});

test('manjak, detalj, knjiga i povratna adresa rade iz prvog prikaza', async (t) => {
  const view = await mount(h(Economy, { ...props, finances: finances(fixture) }),
    { path: '/simulations/4/states/3?tab=economy&from=registar' });
  t.after(view.unmount);
  const { container } = view;
  assert.match(container.querySelector('h3').textContent, /Nedostaje 50 EUR/);
  assert.match(container.querySelector('.ks-economy-equation').textContent, /Riznica100 EUR.*Očekivani prilivi50 EUR.*Dospjela plaćanja200 EUR.*Poslije obračuna−50 EUR.*Saldo obračuna−150 EUR/);
  assert.match(container.querySelector('.ks-economy-detail').textContent, /Rata aktivnog MMF kreditaDugovi i krediti/);
  assert.match(container.querySelector('.ks-economy-confirmed').textContent, /Potvrđeni obračunFebruar 1960 · potez 8.*90 EUR.*70 EUR/);
  await click(findButton(container, 'Porez gradova'));
  assert.match(container.querySelector('.ks-economy-detail').textContent, /Porez stanovništva/);
  await click(findButton(container, 'Knjiga prihoda'));
  const params = new URLSearchParams(view.location.search);
  assert.deepEqual([params.get('view'), params.get('ledger'), params.get('from')], ['ledger', 'income', 'registar']);
  assert.equal(document.activeElement.getAttribute('aria-label'), 'Knjiga prihoda');
  assert.ok(findButton(container, 'Detalji rashoda'));
});

test('nedostupna procjena i potvrda imaju odvojene oznake, a stari URL i prava članice važe', async (t) => {
  const view = await mount(h(Economy, { ...props, finances: finances(null, 'Mreža nije dostupna') }),
    { path: '/simulations/4/states/3?tab=economy' });
  t.after(view.unmount);
  assert.match(view.container.textContent, /Nedostupan podatak.*Procjena nije dostupna.*Riznica100 EUR.*Očekivani prilivi—.*Nema potvrđenog obračuna/);
  assert.ok(findButton(view.container, 'Osvježi procjenu'));
  const oldLink = await mount(h(Economy, { ...props, finances: finances(fixture) }),
    { path: '/simulations/4/states/3?tab=economy&view=income' });
  t.after(oldLink.unmount);
  assert.match(oldLink.container.querySelector('[role="tab"][aria-selected="true"]').textContent, /Knjiga/);
  assert.ok(oldLink.container.querySelector('section[aria-label="Knjiga prihoda"]'));
  assert.deepEqual(resolveEconomyViews(true, { desk: true, memberReadOnly: true }).map(({ key }) => key), ['flow', 'ledger']);
});

test('finansije ostaju u istom opsegu pri kasnom odgovoru i osvježenju', async (t) => {
  const previousFetch = globalThis.fetch;
  const answer = holdFetch();
  const Probe = () => {
    const [id, setId] = React.useState(3);
    const finance = useStateFinances('4', id);
    return h('div', null, h('p', null, `${id}/${finance.record?.state.name ?? 'čeka'}/${finance.isLoading}`),
      h('button', { onClick: () => setId(8) }, 'Druga država'),
      h('button', { onClick: finance.reload }, 'Osvježi'));
  };
  const view = await mount(h(Probe));
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = previousFetch;
  });
  await click(findButton(view.container, 'Druga država'));
  assert.equal(view.container.querySelector('p').textContent, '8/čeka/true');
  const other = { ...fixture, state: { ...state, id: 8, name: 'Primorje' } };
  await answer('GET', '/states/8/finances', { data: other });
  await answer('GET', '/states/3/finances', { data: fixture });
  assert.equal(view.container.querySelector('p').textContent, '8/Primorje/false');
  await click(findButton(view.container, 'Osvježi'));
  assert.equal(view.container.querySelector('p').textContent, '8/Primorje/true');
  await answer('GET', '/states/8/finances', { message: 'Prekinuta veza' }, 404);
  assert.equal(view.container.querySelector('p').textContent, '8/Primorje/false');
});

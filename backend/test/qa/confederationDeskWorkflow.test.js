import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { compareMemberDemand } from '../../../frontend/src/utils/confederationDeskUi.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url))).default;
const Members = load('components/diplomacy/confederation/ConfederationMembersDesk.jsx');
const Economy = load('components/state/ConfederationEconomyDesk.jsx');
const common = { simulationId: 12, stateId: 30 };
const rights = { contributionPercent: 80, unAllowed: false, armyAllowed: false };
const members = [
  { stateId: 4, name: 'Republika A', independenceDesire: 40, powerBias: 2, strength: 15, relationToConfederation: 12, rights },
  { stateId: 5, name: 'Republika B', independenceDesire: 70, powerBias: -20, strength: 22, relationToConfederation: -20, rights }
];
const demand = {
  id: 7, kind: 'confederation_rights_demand', stateId: 30, expiresTurn: 10, post: 'premier',
  payload: { memberId: 5, contributionPercent: 60, rules: { unAllowed: true } }, summary: 'Zahtjev republike B'
};

function mockApi(t, response) {
  const previous = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, request = {}) => {
    const path = new URL(url).pathname;
    const method = request.method ?? 'GET';
    const body = request.body ? JSON.parse(request.body) : null;
    calls.push({ path, method, body });
    return new Response(JSON.stringify({ data: response(path, method) }));
  };
  t.after(() => { globalThis.fetch = previous; });
  return calls;
}

test('poređenje razlikuje izričito traženu nulu i ne dodaje prava izvan zahtjeva', () => {
  assert.deepEqual(compareMemberDemand(rights, { contributionPercent: 0, rules: { unAllowed: true } })
    .map(({ key, requested }) => [key, requested]), [
    ['contribution', '0% bruto prihoda poteza'], ['un', 'Smije tražiti članstvo']
  ]);
});

test('KF iz registra otvara zahtjev po roku i bilježi stvarni ishod za istu članicu', async (t) => {
  let answered = false;
  const foreignDemand = { ...demand, id: 33, stateId: 31 };
  const calls = mockApi(t, (_path, method) => {
    if (method === 'POST') answered = true;
    return { turnNumber: 10, pending: answered ? [] : [demand, foreignDemand],
      recent: answered ? [{ ...demand, status: 'confirmed', resolvedTurn: 10, resultNote: 'Doprinos je 60%.' }] : [] };
  });
  const view = await mount(React.createElement(Members, { ...common, members, canAct: true }),
    { path: '/simulations/12/states/30?tab=relations&panel=confederation' });
  t.after(() => view.unmount());
  const dossier = view.container.querySelector('.ks-dossier');
  assert.match(dossier.querySelector('h2').textContent, /Republika B/);
  assert.match(dossier.textContent, /Važi sadaČlanica traži/);
  assert.match(findButton(view.container.querySelector('.ks-registry'), 'Traže odgovor').textContent, /1/);
  await click(findButton(dossier, 'Prihvati'));
  assert.equal(new URLSearchParams(view.location.search).get('kfMember'), '5');
  assert.match(view.container.querySelector('.ks-dossier').textContent, /Zahtjev prihvaćen.*Doprinos je 60%/);
  assert.deepEqual(calls.find(({ method }) => method === 'POST'), {
    path: '/api/simulations/12/states/30/government/pending-decisions/7/confirm',
    method: 'POST', body: { contributionPercent: 60 }
  });
});

test('registar članica: filter i sortiranje su u adresi, a otvoreni dosije ostaje (REQ-SW-1477)', async (t) => {
  mockApi(t, () => ({ turnNumber: 10, pending: [demand], recent: [] }));
  const view = await mount(React.createElement(Members, { ...common, members, canAct: true }), { path: '/?panel=confederation&kfMember=4' });
  t.after(() => view.unmount());
  const names = () => view.container.querySelector('.ks-registry').querySelectorAll('.ks-name').map((node) => node.textContent);
  assert.deepEqual(names(), ['Republika B', 'Republika A'], 'zahtjev sa rokom je prvi');
  await click(findButton(view.container.querySelector('.ks-registry').querySelector('thead'), 'Članica'));
  assert.deepEqual(names(), ['Republika A', 'Republika B']);
  await click(findButton(view.container.querySelector('.ks-registry-filters'), 'Separatističke'));
  assert.deepEqual(names(), ['Republika B']);
  const search = new URLSearchParams(view.location.search);
  assert.deepEqual([search.get('kfFilter'), search.get('kfSort'), search.get('kfMember')], ['separatist', 'name', '4']);
  assert.match(view.container.querySelector('.ks-dossier').querySelector('h2').textContent, /Republika A/);
});

test('javni prikaz zadržava važeća prava i ne učitava privatne zahtjeve', async (t) => {
  const calls = mockApi(t, () => ({}));
  const view = await mount(React.createElement(Members, { ...common, members, canAct: false }));
  t.after(() => view.unmount());
  assert.match(view.container.textContent, /Važeći uslovi/);
  assert.doesNotMatch(view.container.textContent, /Prihvati/);
  assert.equal(calls.length, 0);
});

test('finansije čuvaju nacrt kroz kartice i šalju samo izmijenjeni doprinos, uključujući nulu', async (t) => {
  const member = { stateId: 5, name: 'Republika B', contributionPercent: 80, estimatedGrossIncome: 200 };
  const record = { confederationMembers: [member], confederationContributionsTotal: 160 };
  const calls = mockApi(t, (_path, method) => method === 'PUT'
    ? { confederationMembers: [{ ...member, contributionPercent: 0 }] } : { members: [], history: [], rules: [] });
  const view = await mount(React.createElement(Economy, { ...common, record, onChanged() {} }),
    { path: '/simulations/12/states/30?tab=economy&view=confederation&kfMember=5' });
  t.after(() => view.unmount());
  const input = view.container.querySelector('.confederation-contribution-input').querySelector('input');
  await React.act(async () => {
    input.value = '0';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const nav = view.container.querySelector('.ks-bar.is-inner');
  await click(findButton(nav, 'Pravila republika'));
  await click(findButton(nav, 'Doprinosi'));
  assert.equal(input.value, '0');
  assert.match(view.container.querySelector('tfoot').textContent, /Ukupno po nacrtu0 EUR/);
  await click(findButton(view.container, 'Sačuvaj doprinose'));
  assert.deepEqual(calls.find(({ method }) => method === 'PUT')?.body, { contributions: [{ memberStateId: 5, contributionPercent: 0 }] });
});

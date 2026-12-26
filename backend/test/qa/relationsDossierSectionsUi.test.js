import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1364 (Issue #883): Odnosi imaju kartice Države, Pregovori i Arhiva, a sporazumi, ambasada i sunarodnici su u dosijeu.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { buildFirstSteps, filterChanges, resolveDeskAddress } = load('utils/relationsSectionsUi.js');
const { buildKinTasks, kinForState, summarizeKin } = load('utils/kinDossierUi.js');
const { buildRelationRows, selectRelationRows } = load('utils/relationsUi.js');
const { describeFilteredStatus } = load('utils/relationsDeskUi.js');
const Workspace = load('components/diplomacy/relations/RelationsWorkspace.jsx').default;
const { UiStyleProvider } = load('context/UiStyleContext.jsx');
const { ConfirmProvider, ToastProvider } = load('components/ui/index.js');
const h = React.createElement;

const KIN = {
  nationality: { name: 'Alfa' }, budgets: { foreign: 90000, infrastructure: 0 }, infrastructureFactor: 1, birthMultiplier: 3, maxPointsPerAction: 20,
  minFund: 10000, majorityPercent: 35, foundBlocker: null, uprisingBlocker: null, sponsorHasPlayer: true,
  hosts: [{ stateId: 3, name: 'Država 3', kinPopulation: 400, movementName: null, cities: [{ id: 31, name: 'Brdo', population: 1000, kinPopulation: 400, sharePercent: 40 }] }],
  targets: [{ stateId: 3, name: 'Država 3', cost: 20000, thresholdPercent: 35, movementName: null, cities: [{ id: 31, name: 'Brdo', kinPopulation: 400, sharePercent: 40, radius: 1 }] }],
  movements: [{ id: 4, name: 'Egzil', isExile: true, hostStateId: 2, hostName: 'Država 2', budget: 5, controlledBy: 'ai' }],
  cities: [
    { id: 31, name: 'Brdo', stateId: 3, stateName: 'Država 3', population: 1000, sharePercent: 40, birthPercent: 50 },
    { id: 21, name: 'Polje', stateId: 2, stateName: 'Država 2', population: 2000, sharePercent: 5, birthPercent: 5 }
  ],
  requests: { movements: [], thirdStates: [], history: [{ id: 1, movementStateId: 4, kind: 'military', turnNumber: 3, accepted: true, reason: 'Pristala' }] }
};
const relation = (stateId, extra = {}) => ({ stateId, name: `Država ${stateId}`, value: 10 * stateId, warIds: [], confederationWarIds: [], ...extra });
const HOSTED = { id: 9, stateId: 3, stateName: 'Država 3', level: 1, capacity: 1, builtTurn: 2, effect: 0, diplomats: [] };
const TREATY = { id: 1, kind: 'trade', status: 'active', stateAId: 1, stateBId: 2, startTurn: 1, endTurn: 11, noticeTurn: null, terms: { durationTurns: 10 } };
const RECORD = {
  turnNumber: 10, state: { id: 1, name: 'Država 1', reputation: 70 }, states: [1, 2, 3, 4].map((id) => ({ id, name: `Država ${id}` })), formerStates: [],
  relations: [relation(2, { embassy: { level: 2, diplomats: 1 } }), relation(3, { isNeighbor: true }), relation(4)],
  treaties: [TREATY], offers: [], unifications: [], unificationOptions: [], casusBelli: [], awaiting: { decisions: [], negotiations: [] },
  wars: [], confederationWars: [], pairEvents: [], events: [], hostedEmbassies: [HOSTED]
};
const address = (query, canAct = true) => {
  const params = new URLSearchParams(query);
  const from = params.get('from');
  return resolveDeskAddress({
    panel: params.get('panel') ?? (from ? 'embassies' : 'states'), rawPanel: params.get('panel'), rawFilter: params.get('filter'),
    section: params.get('section'), selectedId: params.get('with'), from
  }, canAct);
};

test('stare adrese kartica otvaraju registar sa filterom i odjeljkom', () => {
  for (const [panel, filter, section] of [['treaties', 'treaties', 'treaties'], ['embassies', 'embassies', 'embassy'], ['kin', 'kin', 'kin']]) {
    const result = address(`panel=${panel}`);
    assert.deepEqual([result.panel, result.filter, result.section], ['states', filter, section]);
    assert.deepEqual(result.canonical, { panel: null, from: null, with: null, filter, section });
  }
  const embassy = address('from=3');
  assert.deepEqual([embassy.panel, embassy.selectedId, embassy.section, embassy.filter, embassy.hostedSenderId], ['states', '3', 'embassy', 'all', 3]);
  assert.deepEqual(address('panel=talks&offer=4').canonical, {});
  assert.equal(address('panel=confederation').panel, 'confederation');
  assert.equal(address('panel=treaties&filter=war').filter, 'war', 'izričit filter ima prednost');
  const visitor = address('panel=kin', false);
  assert.deepEqual([visitor.filter, visitor.section], ['all', 'relation'], 'tuđi sunarodnici se ne nude');
  assert.deepEqual(filterChanges('embassies'), { filter: 'embassies', section: 'embassy' });
  assert.deepEqual(filterChanges('war'), { filter: 'war' });
  assert.deepEqual(filterChanges('all'), { filter: null });
});

test('filteri ambasada, sunarodnika i sporazuma pokazuju svoj podatak u registru', () => {
  const rows = buildRelationRows(1, { ...RECORD, kin: KIN });
  const names = (filter) => selectRelationRows(rows, { filter }).map((row) => row.stateId);
  assert.deepEqual(names('embassies').sort(), [2, 3], 'naša i njihova ambasada');
  assert.deepEqual(names('treaties'), [2]);
  assert.deepEqual(names('kin'), [3, 2, 4], 'najviše sunarodnika prvo, pa stvorena država');
  const status = (id, filter) => describeFilteredStatus(rows.find((row) => row.stateId === id), filter, { turnNumber: 10, stateId: 1 });
  assert.deepEqual(status(2, 'treaties'), [{ tone: 'warn', text: 'Trgovina do poteza 11' }]);
  assert.match(status(3, 'embassies')[0].text, /Njihova: nivo 1/);
  assert.deepEqual(status(3, 'kin').map((part) => part.text), ['400 sunarodnika', 'Moguć ustanak']);
  assert.deepEqual(status(2, 'kin').map((part) => part.text), ['100 sunarodnika', 'Vlada u egzilu']);
  assert.equal(summarizeKin(null, 2), null);
});

test('poslovi sunarodnika zavise od države', () => {
  assert.deepEqual(buildKinTasks(kinForState(KIN, 3)).tasks.map((task) => task.key), ['movement', 'uprising', 'birth']);
  assert.equal(buildKinTasks(kinForState(KIN, 4)).first, 'requests');
  assert.equal(kinForState(KIN, 4).history.length, 1);
  assert.equal(kinForState(KIN, 2).movements[0].name, 'Egzil');
});

test('prazna partija nudi prve korake, a poslije prvog posla ih nema', () => {
  const empty = { ...RECORD, treaties: [], hostedEmbassies: [], relations: [relation(2), relation(3, { isNeighbor: true, embassyBlocker: 'Zabrana' })] };
  const steps = buildFirstSteps(buildRelationRows(1, { ...empty, kin: KIN }));
  assert.deepEqual(steps.map((step) => [step.key, step.stateId]), [['treaty', 3], ['embassy', 2], ['kin', 3]]);
  assert.deepEqual(buildFirstSteps(buildRelationRows(1, RECORD)), []);
  assert.deepEqual(buildFirstSteps([]), []);
});

async function open(t, query, record = RECORD) {
  const answer = holdFetch();
  const forms = [];
  let reloads = 0;
  const access = { usesSeats: true, ownsState: (id) => id === 1, ownedStates: [{ id: 1 }], canUseGmTools: false, status: { proposals: [] } };
  const handlers = { openForm: (...args) => forms.push(args), reload: async () => { reloads += 1; }, answerOffer() {}, answerUnification() {}, cancelAlliance() {} };
  const view = await mount(h(ToastProvider, null, h(ConfirmProvider, null, h(UiStyleProvider, { value: 'komanda' }, h(Workspace, {
    simulationId: 1, stateId: 1, record, access, canAct: true, busy: false, handlers, desk: true
  })))), { path: `/simulations/1/states/1?tab=relations${query}` });
  t.after(() => view.unmount());
  return { view, answer, forms, reloads: () => reloads, params: () => new URLSearchParams(view.location.search), text: () => view.container.querySelector('.ks-dossier').textContent };
}

test('ambasada se gradi iz dosijea i osvježava Odnose', async (t) => {
  const page = await open(t, '&panel=embassies&with=2');
  const embassy = { sender: { id: 1, name: 'Država 1' }, host: { id: 2, name: 'Država 2' }, blocker: null, level: 2, invested: 1, capacity: 2, multiplier: 1.25, upgradeCost: 45000, budget: 90000, relation: 20, forecast: null, diplomats: [], candidates: [] };
  await page.answer('GET', '/embassies/2', { data: embassy });
  assert.match(page.text(), /Ambasada nivoa 2/);
  await click(findButton(page.view.container, 'Uloži u ambasadu'));
  await page.answer('POST', '/embassies/2/invest', { data: { ...embassy, level: 3 } });
  assert.match(page.text(), /Ambasada nivoa 3/);
  assert.equal(page.reloads(), 1);
});

test('vlada u egzilu se osniva iz dosijea, a promjena filtera zamjenjuje staru adresu', async (t) => {
  const page = await open(t, '&panel=kin');
  assert.match(page.view.container.textContent, /Učitavanje sunarodnika/);
  await page.answer('GET', '/national-support', { data: KIN });
  assert.match(page.text(), /Država 3/);
  const form = page.view.container.querySelector('.ks-form');
  assert.ok(findButton(form, 'Osnuj vladu u egzilu'));
  await React.act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await page.answer('POST', '/national-support/government', { data: { control: 'ai' } });
  await page.answer('GET', '/national-support', { data: { ...KIN, hosts: [{ ...KIN.hosts[0], movementName: 'Alfa - vlada u egzilu' }] } });
  assert.equal(page.reloads(), 1);
  await click(findButton(page.view.container, 'Rast nacije'));
  assert.match(page.text(), /Uloži u rast nacije/);
  await click(findButton(page.view.container, 'Sve'));
  assert.equal(page.params().get('panel'), null);
  assert.equal(page.params().get('filter'), null);
  assert.equal(page.params().get('section'), 'kin', 'odjeljak ostaje pri promjeni filtera');
});

test('prvi korak otvara obrazac ponude za izabranu državu', async (t) => {
  const empty = { ...RECORD, treaties: [], hostedEmbassies: [], relations: [relation(2), relation(3, { isNeighbor: true })] };
  const page = await open(t, '', empty);
  assert.match(page.text(), /Šta možeš prvo uraditi/);
  await click(findButton(page.view.container, 'Ponudi sporazum: Država 3'));
  assert.deepEqual(page.forms, [['treaty', 3]]);
  assert.equal(page.params().get('with'), '3');
});

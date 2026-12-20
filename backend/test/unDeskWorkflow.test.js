import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, holdFetch, loadFrontendModule, mount, requireFrontend } from './frontendDomHarness.js';
import { resolveUnDispatchReturn } from '../../frontend/src/utils/unDeskUi.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url)));
const Page = load('pages/SimulationUnPage.jsx').default;
const Shell = load('components/shell/GameShell.jsx').default;
const useShellSimulation = load('hooks/useShellSimulation.js').default;
const useSimulationUnActions = load('hooks/useSimulationUnActions.js').default;
const { buildUnDispatches } = load('utils/unDeskUi.js');
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;
const root = '/simulations/8';
const states = [
  { id: 1, playerId: 1, name: 'Republika', budget: 4000 },
  { id: 2, playerId: 2, name: 'Kraljevina', budget: 3000 },
  { id: 3, playerId: null, name: 'Neutralna', budget: 2500 }
];
const players = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Marko' }, { id: 3, name: 'Posmatrač' }];
const memberStates = states.map(({ id, name }) => ({ stateId: id, stateName: name, budget: 1000, taxPercent: 0 }));
const resolution = (id, title, extra = {}) => ({
  id, resolutionNumber: id, title, proposerStateName: 'Kraljevina', description: `Sadržaj ${title}`,
  resolutionKind: 'new', status: 'pending', createdYear: 1951, createdMonth: 4,
  rules: [], votes: [], yesVotes: 0, noVotes: 0, ...extra
});
const proposals = [
  resolution(43, 'Čeka odgovor'),
  resolution(44, 'Već glasano', { yesVotes: 1, votes: [{ voterStateId: 1, voterStateName: 'Republika', vote: 'yes' }] }),
  resolution(45, 'Važeća odluka', { status: 'adopted', isEnforced: true, yesVotes: 2, decidedYear: 1951, decidedMonth: 7 }),
  resolution(46, 'Završena odluka', { status: 'rejected', yesVotes: 0, noVotes: 2, decidedYear: 1951, decidedMonth: 7 })
];

async function open(t, path, { player = 1, mode = 'multiplayer', resolutions = proposals, shell = false, settle = false } = {}) {
  const before = globalThis.fetch;
  localStorage.setItem('armiskop.multiplayer.seat.8', String(player));
  let simulation = {
    id: 8, mode, name: 'Partija', states, players, armies: [], turnNumber: 7,
    unOrganization: { memberStates, nonMemberStates: [], membershipRequests: [], resolutions, majorityThreshold: 2,
      imfLoans: [], treasuryBudget: 2340, complianceBoard: [], recentBudgetTransfers: [] }
  };
  const writes = [];
  globalThis.fetch = async (url, request = {}) => {
    const pathname = new URL(url).pathname.slice(4);
    if (request.method === 'POST') {
      const body = JSON.parse(request.body);
      writes.push({ pathname, body });
      simulation = {
        ...simulation,
        unOrganization: { ...simulation.unOrganization, resolutions: simulation.unOrganization.resolutions.map((entry) => entry.id === 43
          ? { ...entry, status: settle ? 'adopted' : 'pending', isEnforced: settle, decidedYear: 1951, decidedMonth: 7,
            yesVotes: settle ? 2 : 1, votes: [{ voterStateId: body.voterStateId, voterStateName: 'Republika', vote: body.vote }] } : entry) }
      };
    }
    const data = pathname === root || request.method === 'POST' ? simulation
      : pathname.endsWith('/status') ? { players, proposals: [] }
        : pathname.endsWith('/finances') ? { state: states[0], simulation, incomeForecast: { total: 300 }, obligations: { total: 40 } }
          : { pending: [], turnNumber: 7 };
    return new Response(JSON.stringify({ data }));
  };
  const routes = h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/un', element: h(Page) }),
    h(Route, { path: '/simulations/:simulationId/cities', element: h('p', null, 'Izvorni registar') }));
  const view = await mount(h(MultiplayerProvider, { simulationId: 8 }, shell ? h(Shell, { simulationId: 8 }, routes) : routes), { path });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem('armiskop.multiplayer.seat.8');
    globalThis.fetch = before;
  });
  return { view, writes };
}

test('UN prvo prikazuje neprijavljeni glas i čuva dosije sa predatim glasom', async (t) => {
  const { view, writes } = await open(t, `${root}/un`);
  const { container } = view;
  assert.match(container.querySelector('.ks-un-dossier').textContent, /#43 · Čeka odgovor/);
  assertSameNode(container.querySelector('[data-resolution="45"]'), null);
  await click(findButton(container.querySelector('.un-ballot'), 'ZA'));
  assert.deepEqual(writes, [{ pathname: `${root}/un/resolutions/43/votes`, body: { voterStateId: 1, vote: 'yes' } }]);
  assert.match(container.querySelector('.ks-un-dossier').textContent, /Glas je upisan/);
  assert.equal(container.querySelector('.un-segment.yes').getAttribute('aria-pressed'), 'true');
  assert.match(container.querySelector('[data-resolution="43"]').textContent, /Glas predat/);
});

test('zatvaranje glasanjem otvara rezultat iste rezolucije i uklanja komande', async (t) => {
  const { view } = await open(t, `${root}/un?tab=resolutions&section=votes&resolution=43`, { settle: true });
  await click(findButton(view.container.querySelector('.un-ballot'), 'ZA'));
  assert.match(view.container.querySelector('.ks-un-dossier').textContent, /#43 · Čeka odgovor.*Na snazi.*ZA 2/);
  assertSameNode(view.container.querySelector('.un-ballot'), null);
  assert.equal(view.container.querySelector('[data-resolution="43"]').getAttribute('aria-pressed'), 'true');
});

test('posmatrač vidi rezultat bez glasa, arhiva i važeće odluke su odvojene', async (t) => {
  const { view } = await open(t, `${root}/un`, { player: 3 });
  const { container } = view;
  assert.match(container.querySelector('.ks-un-dossier').textContent, /Posmatraš glasanje/);
  assertSameNode(container.querySelector('.un-ballot'), null);
  await click(findButton(container, 'Arhiva'));
  assert.match(container.querySelector('.ks-un-dossier').textContent, /Završena odluka.*Odbijena/);
  assertSameNode(container.querySelector('[data-resolution="45"]'), null);
  await click(findButton(container, 'Na snazi'));
  assert.match(container.querySelector('.ks-un-dossier').textContent, /Važeća odluka/);
});

test('depeša otvara tačan dosije, a povratak ponovo otvara ladicu na istom filtru', async (t) => {
  const { view } = await open(t, `${root}/cities?mine=1&q=grad`, { shell: true });
  const button = view.container.querySelector('.gs-dispatch-button');
  await click(button);
  const drawer = () => document.body.querySelector('[id="gs-dispatch-drawer"]');
  assert.ok(drawer());
  const link = findButton(drawer(), 'Čeka odgovor');
  assert.ok(link);
  assertSameNode(findButton(drawer(), 'Već glasano'), null);
  await click(link);
  assert.equal(view.location.pathname, `${root}/un`);
  assert.match(view.container.querySelector('.ks-un-dossier').textContent, /#43 · Čeka odgovor/);
  await click(findButton(view.container, 'Nazad na depeše'));
  assert.equal(view.location.pathname, `${root}/cities`);
  assert.equal(view.location.search, '?mine=1&q=grad');
  assert.ok(drawer());
  assert.equal(resolveUnDispatchReturn(new URLSearchParams({ from: '/simulations/9/cities?unDepese=1' }), 8), null);
});

test('potvrda glasa ostaje u HUD-u kad naknadno stigne stari odgovor', async (t) => {
  const fetch = globalThis.fetch;
  const dispatchEvent = globalThis.dispatchEvent;
  globalThis.dispatchEvent = (event) => document.dispatchEvent(event);
  const answer = holdFetch();
  const snapshot = (votes) => ({ id: 8, turnNumber: 7, unOrganization: {
    memberStates, resolutions: [resolution(43, 'Čeka odgovor', { votes })]
  } });

  function VoteAndDispatchCount() {
    const { simulation } = useShellSimulation(8);
    const actions = useSimulationUnActions(8, () => {});
    const count = buildUnDispatches(simulation?.unOrganization, (id) => id === 1).length;
    return h('div', null,
      h('button', { onClick: () => actions.voteResolution(43, 1, 'yes') }, 'ZA'),
      h('output', null, count)
    );
  }

  const view = await mount(h(VoteAndDispatchCount));
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = fetch;
    globalThis.dispatchEvent = dispatchEvent;
  });
  const count = () => view.container.querySelector('output').textContent;

  await click(findButton(view.container, 'ZA'));
  await answer('POST', `${root}/un/resolutions/43/votes`, { data: snapshot([{ voterStateId: 1, vote: 'yes' }]) });
  assert.equal(count(), '0');
  await answer('GET', root, { data: snapshot([]) });
  assert.equal(count(), '0');
});

test('prazan UN zadržava pristup Trezoru i Nadzoru', async (t) => {
  const { view } = await open(t, `${root}/un`, { resolutions: [] });
  const { container } = view;
  assert.match(container.textContent, /Nema otvorenih glasanja/);
  await click(findButton(container, 'Trezor'));
  assert.match(container.textContent, /Finansije organizacije.*2\.340 EUR/);
  await click(findButton(container, 'Nadzor'));
  assert.match(container.textContent, /Sprovođenje rezolucija/);
});

test('stara adresa Pregleda ima odvojene ploče i vodi na tačno glasanje', async (t) => {
  const { view } = await open(t, `${root}/un?tab=overview`, { shell: true });
  const { container } = view;
  const attention = container.querySelector('.ks-un-attention-scroll');
  const summary = container.querySelector('.ks-un-overview-summary');
  assert.match(attention.textContent, /Čeka odgovor/);
  assert.match(summary.textContent, /Trezor.*Članice.*Najnovije/);
  assert.equal(attention.getAttribute('tabindex'), '0');
  assert.equal(summary.getAttribute('tabindex'), '0');
  await click(attention.querySelector('button'));
  const params = new URLSearchParams(view.location.search);
  assert.equal(params.get('tab'), 'resolutions');
  assert.equal(params.get('resolution'), '43');
  assert.match(container.querySelector('.ks-un-dossier').textContent, /#43 · Čeka odgovor/);
});

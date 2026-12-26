import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';
import {
  all, buildWarScenario, createStandardBattle, getBattleDetailRecord, getWarDetailRecord, removeTemporaryDatabase, strongTank, weakTank
} from '../helpers/warBattleTestHarness.js';
import { armyBattleLinks, resolveArmyBattleReturn } from '../../../frontend/src/utils/warDeskUi.js';

const { listWarRecords } = await import('../../src/services/simulationWarService.js');
const { findSimulationArmyStructureById } = await import('../../src/repositories/simulationArmyStructureReadRepository.js');
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Wars = load('pages/SimulationWarsPage.jsx').default;
const War = load('pages/SimulationWarDetailPage.jsx').default;
const Battle = load('pages/SimulationBattleDetailPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
const { simulationId, warId } = scenario;
await createStandardBattle(scenario);
const [{ id: battleId }] = await all('SELECT id FROM simulation_battles ORDER BY id DESC LIMIT 1');
const actualBattle = await getBattleDetailRecord(simulationId, warId, battleId);
const actualWar = await getWarDetailRecord(simulationId, warId);
const snapshot = await listWarRecords(simulationId);
const summary = { ...snapshot.wars[0], openNegotiationCount: 1, peaceAwaitingPlayerIds: [1] };
const states = [{ id: scenario.attackerStateId, playerId: 1 }, { id: scenario.defenderStateId, playerId: 2 }];
const players = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Marko' }, { id: 3, name: 'Posmatrač' }];
const root = `/simulations/${simulationId}`;
const from = (path, returnTo) => `${path}${path.includes('?') ? '&' : '?'}from=${encodeURIComponent(returnTo)}`;
const firstWar = `${root}/wars/${warId}`;
const closedWar = `${root}/wars/91`;
const agreement = (id, name) => ({
  id, name, scope: 'comprehensive', scopeLabel: 'Sveobuhvatan mir', signatories: [], exitedParticipants: [],
  clauses: [], zoneSettlements: [], signedYear: 1951, signedMonth: 8, endedWar: true
});
const negotiation = (id, name, status, awaiting = false) => ({
  id, status, rounds: [{ id, roundNumber: 2, senderStateName: 'Odbrambena', status: status === 'open' ? 'pending' : 'accepted',
    requiredPlayerIds: [1], approvedPlayerIds: [], requiredAiStates: [], body: { name, scope: 'ceasefire', ceasefireDurationMonths: 6, clauses: [] } }],
  actions: { awaitingMe: awaiting, canAccept: awaiting, canReject: awaiting, canCounter: awaiting }
});
const offers = [negotiation(34, 'Ponuda za odgovor', 'open', true), negotiation(33, 'Potpisani pregovor', 'accepted'), negotiation(35, 'Ponuda na čekanju', 'open')];
const archived = { ...actualWar, war: { ...actualWar.war, status: 'completed', id: 91, name: 'Završeni rat' },
  activeBattles: [], completedBattles: [{ ...actualBattle.battle, id: 92, status: 'completed', name: 'Završena bitka' }],
  peaceAgreements: [agreement(101, 'Prvi sporazum'), agreement(102, 'Traženi sporazum')] };

test.after(removeTemporaryDatabase);

async function open(t, path, { player = 1, mode = 'multiplayer', shell: Shell = null } = {}) {
  const before = globalThis.fetch;
  const simulation = { ...snapshot.simulation, mode, states, players };
  localStorage.setItem(`armiskop.multiplayer.seat.${simulationId}`, String(player));
  const registry = { ...snapshot, wars: [summary, { ...summary, id: 91, status: 'completed', name: 'Završeni rat',
    activeBattleCount: 0, completedBattleCount: 1, openNegotiationCount: 0 }] };
  globalThis.fetch = async (url) => {
    const address = new URL(url).pathname.slice(4);
    const record = address === root ? simulation : address === `${root}/wars` ? registry
      : address === firstWar ? actualWar : address === closedWar ? archived
        : address === `${firstWar}/battles/${battleId}` ? actualBattle
          : address === `${closedWar}/battles/92` ? { ...actualBattle, war: archived.war, battle: archived.completedBattles[0] }
            : address.endsWith('/peace-negotiations') ? offers.map((offer) => player === 1 ? offer : { ...offer, actions: {} })
              : address.endsWith('/status') ? { players, proposals: [] } : address.endsWith('/finances')
                ? { state: { ...states[0], budget: 500 }, simulation, incomeForecast: { total: 120 }, obligations: { total: 60 } } : {};
    return new Response(JSON.stringify({ data: record }));
  };
  const routes = h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/wars', element: h(Wars) }),
    h(Route, { path: '/simulations/:simulationId/wars/:warId', element: h(War) }),
    h(Route, { path: '/simulations/:simulationId/wars/:warId/battles/:battleId', element: h(Battle) }));
  const view = await mount(h(MultiplayerProvider, { simulationId }, Shell ? h(Shell, { simulationId }, routes) : routes), { path });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem(`armiskop.multiplayer.seat.${simulationId}`);
    globalThis.fetch = before;
  });
  return view;
}

test('registar aktivnih ima direktnu ponudu i pamti opseg, pretragu, redoslijed i rat', async (t) => {
  const { container } = await open(t, `${root}/wars?mine=1&sort=name:asc&q=Granicni`);
  assertSameNode(findButton(container, 'Završeni rat'), null);
  await click(findButton(container, 'Odgovori na ponudu'));
  assert.match(container.querySelector('.ks-negotiation-detail').textContent, /Ponuda za odgovor/);
  assert.ok(findButton(container, 'Prihvati'));
  assertSameNode(findButton(container.querySelector('.ks-negotiation-register'), 'Potpisani pregovor'), null);
  const back = findButton(container.querySelector('.war-crumbs'), 'Ratovi i bitke');
  const route = new URL(back.getAttribute('href'), 'https://armiskop.test');
  assert.deepEqual(Object.fromEntries(route.searchParams), { mine: '1', sort: 'name:asc', q: 'Granicni', war: String(warId) });
  await click(back);
  const restored = container.querySelector(`[data-war-id="${warId}"]`);
  assert.ok(restored);
  assertSameNode(document.activeElement, restored, 'povratak iz pregovora');
});

test('link na završeni sporazum otvara samo traženi dokument i arhivu bitaka', async (t) => {
  const view = await open(t, `${closedWar}?tab=peace&agreement=102`);
  const { container } = view;
  assert.match(container.querySelector('.peace-agreement-card').textContent, /Traženi sporazum/);
  assert.equal(container.querySelectorAll('.peace-agreement-card').length, 1);
  assertSameNode(findButton(container, 'Ponudi mir'), null);
  await click(findButton(container, 'Završene bitke'));
  assert.equal(new URLSearchParams(view.location.search).get('report'), 'battles');
  await click(findButton(container, 'Otvori bitku'));
  assert.equal(view.location.pathname, `${closedWar}/battles/92`);
  assert.match(container.querySelector('.br-decisions').textContent, /samo za čitanje/);
  assertSameNode(findButton(container, 'Povuci se'), null);
});

test('posmatrač nema komande bitke, a stara adresa čuva selekciju i kameru mape', async (t) => {
  const map = `${root}/map?selection=unit-4&camera=2%2C3%2C1.4`;
  const { container } = await open(t, from(`${firstWar}/battles/${battleId}`, map), { player: 3 });
  assert.match(container.querySelector('.br-decisions').textContent, /Posmatraš bitku/);
  assertSameNode(findButton(container, 'Povuci se'), null);
  assertSameNode(findButton(container, 'Ponudi mir'), null);
  assert.equal(findButton(container, 'Nazad na mapu').getAttribute('href'), map);
});

test('vojska ima tačan povratak iz svake bitke, a ponuda mira čuva kontekst', async (t) => {
  const armyId = scenario.attackerForce.armyId;
  const army = await findSimulationArmyStructureById(simulationId, armyId);
  const engaged = army.groups.find(({ engagedBattleId }) => engagedBattleId === battleId);
  assert.equal(engaged.engagedWarId, warId);
  const origin = `${root}/armies/${armyId}?view=structure&node=${engaged.id}&from=${encodeURIComponent(`${root}/armies?mine=1&army=${armyId}`)}`;
  const groups = [engaged, { ...engaged, engagedBattleId: 934, engagedWarId: 935, engagedBattleName: 'Druga bitka' }, engaged];
  const links = armyBattleLinks(groups, simulationId, origin);
  assert.equal(links.length, 2);
  assert.equal(links[1].to, from(`${root}/wars/935/battles/934`, origin));
  assert.equal(resolveArmyBattleReturn(new URLSearchParams({ from: '/simulations/999/armies/1' }), simulationId), null);
  const view = await open(t, links[0].to);
  const { container } = view;
  assert.equal(findButton(container, 'Nazad na vojsku').getAttribute('href'), origin);
  await click(findButton(container, 'Ponudi mir'));
  assert.equal(view.location.pathname, firstWar);
  assert.equal(new URLSearchParams(view.location.search).get('battle'), String(battleId));
  assert.ok(document.body.querySelector('[role="dialog"]'));
  assert.equal(findButton(container, 'Nazad na bitku').getAttribute('href'), links[0].to);
});

test('stara direktna ponuda mira posmatraču ne otvara obrazac', async (t) => {
  const { container } = await open(t, `${firstWar}?peace=1`, { player: 3 });
  assertSameNode(document.body.querySelector('[role="dialog"]'), null);
  assertSameNode(findButton(container, 'Ponudi mir'), null);
});

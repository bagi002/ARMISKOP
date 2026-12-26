import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1364, REQ-SW-1472: radna površina Odnosi na Komandnom stolu, jedinom prikazu igre.
const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const load = (path) => loadFrontendModule(src(path));
const Workspace = load('components/diplomacy/relations/RelationsWorkspace.jsx').default;
const { describeOfferOutcome, describeRelationStatus, nextColumnSort, resolveColumnSort } = load('utils/relationsDeskUi.js');
const { RELATION_SORTS } = load('utils/relationsUi.js');
const { buildDeskEntries } = load('utils/deskNavUi.js');
const { buildRailGroups } = load('utils/gameShellUi.js');
const h = React.createElement;

// Dvije države sa svim vrstama podataka koje kartica prikazuje.
const treaty = (id, kind, other, extra = {}) => ({ id, kind, status: 'active', stateAId: 1, stateBId: other, startTurn: 1, endTurn: 12, noticeTurn: null, terms: { durationTurns: 8, direction: 'mutual' }, ...extra });
const offer = (id, from, to, extra = {}) => ({ id, kind: 'trade', status: 'pending', fromStateId: from, toStateId: to, deadlineTurn: 11, terms: { durationTurns: 9 }, ...extra });
const unification = (id, host, absorbed) => ({ id, status: 'pending', hostStateId: host, absorbedStateId: absorbed, hostName: `Država ${host}`, absorbedName: `Država ${absorbed}`, deadlineTurn: 12 });
const forecast = { change: -1.5, decay: -2, treaties: 0.5 };
const STATES = [1, 2, 3].map((id) => ({ id, name: `Država ${id}` }));
const RECORD = {
  turnNumber: 10, state: { id: 1, name: 'Država 1', reputation: 77 }, states: STATES, formerStates: [],
  relations: [
    { stateId: 2, name: 'Država 2', value: -40, reputation: 55, color: '#123456', forecast, isNeighbor: true, warIds: [7], confederationWarIds: [8], embassy: { level: 2, diplomats: 3 }, confederationLink: 'sibling' },
    { stateId: 3, name: 'Država 3', value: 60, reputation: 90, forecast, sharedWarIds: [7], embassyBlocker: 'Nema dovoljno novca' }
  ],
  treaties: [treaty(1, 'trade', 3), treaty(2, 'alliance', 3, { endTurn: null }), treaty(3, 'passage', 2, { status: 'expired' })],
  offers: [offer(1, 2, 1), offer(2, 1, 3), offer(3, 3, 1, { status: 'rejected', resultNote: 'Bez dogovora' })],
  unifications: [unification(4, 2, 1), unification(5, 1, 3)],
  unificationOptions: [{ stateId: 2, blocker: 'Države su u ratu' }, { stateId: 3, blocker: null }],
  casusBelli: [{ holderStateId: 1, againstStateId: 2, turnNumber: 9, reason: 'Odbijen ultimatum' }],
  awaiting: { decisions: [{ id: 6, kind: 'credit_offer', summary: 'Kredit od Države 2', expiresTurn: 11, counterpartId: 2 }], negotiations: [{ id: 9, warName: 'Rat za rijeku' }] },
  wars: [{ warId: 7, name: 'Rat za rijeku', startTurn: 4, enemyNames: ['Država 2'] }],
  confederationWars: [{ warId: 8, name: 'Savezni rat', startTurn: 5, enemyNames: ['Država 2'] }],
  pairEvents: [{ id: 1, kind: 'grant', stateAId: 2, stateBId: 1, turnNumber: 3, relationDelta: 4, note: 'Pomoć' }],
  events: [{ id: 1, kind: 'grant', stateAId: 2, stateBId: 1, turnNumber: 3, relationDelta: 4, note: 'Pomoć' }], hostedEmbassies: []
};
const ACCESS = { usesSeats: true, player: { id: 5 }, ownsState: (id) => id === 1, ownedStates: [{ id: 1, name: 'Država 1' }], canUseGmTools: false, status: { proposals: [] } };
const noop = () => {};
const HANDLERS = { openForm: noop, reload: noop, answerOffer: noop, answerUnification: noop, cancelAlliance: noop };

test('red registra prvo kaže rat i šta čeka odgovor, a tuđa država ne čeka mene', () => {
  const row = { treaties: [{ kind: 'trade' }, { kind: 'trade' }], awaitingCount: 2, atWar: true, sentCount: 0 };
  assert.deepEqual(describeRelationStatus(row).map((part) => part.text), ['U ratu', 'Čeka tebe ×2']);
  assert.equal(describeRelationStatus(row, false)[1].text, 'Čeka odgovor ×2');
  assert.deepEqual(describeRelationStatus({ treaties: [] }), [{ tone: 'quiet', text: 'Bez sporazuma' }]);
});

test('posljedice odgovora prate pravila igre, a zaglavlja kolona pokrivaju svako sortiranje', () => {
  const pact = describeOfferOutcome({ kind: 'non_aggression', terms: { durationTurns: 16 } }, { change: -1.18, turnNumber: 210, treatyCount: 1 });
  assert.deepEqual(pact.accept.slice(0, 2), ['Pakt važi od poteza 210 do poteza 226.', 'Odnos se mijenja za −0,18 po potezu umjesto −1,18.']);
  assert.equal(pact.reject.length, 3);
  assert.equal(describeOfferOutcome({ kind: 'trade' }, {}).reject.length, 2);
  assert.match(describeOfferOutcome({ kind: 'ultimatum' }, {}).reject[0], /pada za 25/);
  assert.match(describeOfferOutcome({ kind: 'alliance_call' }, {}).reject[0], /pada za 40/);
  const sorts = RELATION_SORTS.map((entry) => entry.key);
  assert.deepEqual(sorts.filter((sort) => !['name', 'status', 'value', 'change'].some((column) => [nextColumnSort(column, 'x'), nextColumnSort(column, 'best')].includes(sort))), []);
  assert.deepEqual(resolveColumnSort('worst'), { key: 'value', direction: 'asc' });
});

test('GM gornja traka ima svako odredište punog lijevog menija', () => {
  const entries = buildDeskEntries('full');
  const keys = entries.flatMap((entry) => entry.items.map((item) => item.key));
  const rail = buildRailGroups('full').flatMap((group) => group.items.map((item) => item.key));
  assert.deepEqual([...keys].sort(), [...rail].sort());
  assert.equal(entries.length, 5);
});

test('stalna traka ima odredišta bez menija i čuva direktnu ponudu', () => {
  const offer = RECORD.offers.find((entry) => entry.status === 'pending' && entry.toStateId === 1);
  const html = renderInRouter(h(Workspace, {
    simulationId: '1', stateId: 1, record: RECORD, access: ACCESS, canAct: true, handlers: HANDLERS,
    dissolution: 'RASPUŠTANJE'
  }), `/simulations/1/states/1?tab=relations&panel=talks&offer=${offer.id}&with=2&filter=war`);
  assert.match(html, /role="tablist" aria-label="Odnosi"/);
  assert.deepEqual([...html.matchAll(/role="tab"[^>]*>([^<]+)/g)].map((match) => match[1]), ['Države', 'Pregovori', 'Arhiva']);
  assert.match(html, /role="tab"[^>]*aria-selected="true"[^>]*>Pregovori/);
  assert.match(html, /Ako prihvatiš/);
  assert.doesNotMatch(html, /class="ks-more/);
});

test('Konfederacija je stalna kartica za konfederaciju i članicu, a država bez članstva je nema (REQ-SW-1477)', () => {
  const state = (record) => renderInRouter(h(Workspace, {
    simulationId: '1', stateId: 1, record, access: ACCESS, canAct: true, handlers: HANDLERS
  }), '/simulations/1/states/1?tab=relations');
  assert.match(state({ ...RECORD, confederationMembership: { confederationId: 4 } }), /role="tab"[^>]*>Konfederacija/);
  assert.match(state({ ...RECORD, confederationMembers: { members: [{}, {}] } }), /role="tab"[^>]*>Konfederacija/);
  assert.doesNotMatch(state(RECORD), /role="tab"[^>]*>Konfederacija/);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { renderInRouter } from '../helpers/frontendRenderHarness.js';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const load = (path) => loadFrontendModule(src(path));
const Workspace = load('components/diplomacy/relations/RelationsWorkspace.jsx').default;
const { UiStyleProvider } = load('context/UiStyleContext.jsx');
const { describeUnificationOutcome } = load('utils/relationsDeskUi.js');
const h = React.createElement;

const offer = (id, from, to, extra = {}) => ({ id, kind: 'trade', status: 'pending', fromStateId: from, toStateId: to, deadlineTurn: 11, terms: { durationTurns: 9, text: 'Žito za ugalj' }, ...extra });
const unification = (id, host, absorbed, extra = {}) => ({
  id, status: 'pending', hostStateId: host, absorbedStateId: absorbed, hostName: `Država ${host}`, absorbedName: `Država ${absorbed}`, deadlineTurn: 12, ...extra
});
const RECORD = {
  turnNumber: 10, state: { id: 1, name: 'Država 1', reputation: 77 },
  states: [1, 2, 3].map((id) => ({ id, name: `Država ${id}` })), formerStates: [],
  relations: [
    { stateId: 2, name: 'Država 2', value: -40, reputation: 55, forecast: { change: -1.5, decay: -2, treaties: 0.5 }, warIds: [], confederationWarIds: [] },
    { stateId: 3, name: 'Država 3', value: 60, reputation: 90, forecast: { change: 0.5, decay: 0, treaties: 0.5 }, warIds: [], confederationWarIds: [] }
  ],
  treaties: [], offers: [offer(1, 2, 1), offer(2, 1, 3), offer(3, 3, 1, { status: 'rejected', resultNote: 'Bez dogovora' })],
  unifications: [unification(4, 2, 1), unification(5, 1, 3, { status: 'withdrawn', resultNote: 'Povučeno' })],
  unificationOptions: [], casusBelli: [], awaiting: { decisions: [], negotiations: [] }, wars: [], confederationWars: [],
  pairEvents: [], events: [], hostedEmbassies: []
};
const ACCESS = { usesSeats: true, player: { id: 5 }, ownsState: (id) => id === 1, ownedStates: [{ id: 1 }], canUseGmTools: false, status: { proposals: [] } };
const HANDLERS = { openForm() {}, reload() {}, answerOffer() {}, answerUnification() {}, cancelAlliance() {} };

function renderTalks(query, canAct = true) {
  return renderInRouter(h(UiStyleProvider, { value: 'komanda' }, h(Workspace, {
    simulationId: '1', stateId: 1, record: RECORD, access: ACCESS, canAct, busy: false, handlers: HANDLERS, desk: true
  })), `/simulations/1/states/1?tab=relations&panel=talks${query}`);
}

test('pošta otvara isti dosije i čuva povratak na izabranu poruku', async () => {
  const { mailOfferHref, mailReturnHref, ministryReturnPath, dossierReturnLabel } = await import('../../../frontend/src/utils/diplomacyNavigationUi.js');
  const href = mailOfferHref(8, { id: 'offer-4', type: 'treaty_offer', offerId: 4, toStateId: 9 });
  assert.equal(mailReturnHref(8, 'offer-4'), '/simulations/8?posta=offer-4');
  assert.equal(ministryReturnPath(new URLSearchParams(href.split('?')[1]), 8), '/simulations/8?posta=offer-4');
  assert.equal(dossierReturnLabel('/simulations/8?posta=offer-4'), 'Nazad na poštu');
  assert.equal(dossierReturnLabel('/simulations/8/diplomacy?tab=matrix&state=6'), 'Nazad na diplomatiju');
  assert.equal(dossierReturnLabel('/simulations/8/states/9?tab=relations&with=6&filter=war'), 'Nazad na registar');
  assert.equal(ministryReturnPath(new URLSearchParams('ministryFrom=https://example.test'), 8), null);
});

test('primljena ponuda u Pregovorima pokazuje uslove i posljedice prije odgovora', () => {
  const html = renderTalks('&offer=1&ministryFrom=%2Fsimulations%2F1%3Fposta%3Doffer-1');
  assert.match(html, /Država 2 → Država 1/);
  assert.match(html, /Žito za ugalj/);
  assert.match(html, /Ako prihvatiš/);
  assert.match(html, /Ako odbiješ/);
  assert.match(html, /Prihvati sporazum/);
  assert.match(html, /Odbij/);
  assert.match(html, /Nazad na poštu/);
  assert.doesNotMatch(html, /Povuci/);
});

test('poslata ponuda daje pošiljaocu Povuci, a tuđi igrač nema radnje', () => {
  const sent = renderTalks('&offer=2');
  assert.match(sent, /Povuci/);
  assert.doesNotMatch(sent, /Prihvati sporazum/);
  const other = renderTalks('&offer=1', false);
  assert.match(other, /Samo pregled|Ponude šalje samo vlasnik ove države/);
  assert.doesNotMatch(other, /Prihvati sporazum|Odbij|Povuci/);
});

test('ujedinjenje, završeni i nedostupan predmet imaju stanje i povratak', () => {
  const pending = renderTalks('&unification=4');
  assert.match(pending, /Ujedinjenje/);
  assert.match(pending, /Ako prihvatiš/);
  assert.match(pending, /Prihvati ujedinjenje/);
  assert.match(pending, /prestaje da postoji/);
  const closed = renderTalks('&offer=3');
  assert.match(closed, /Odbijena/);
  assert.match(closed, /Bez dogovora/);
  assert.doesNotMatch(closed, /Prihvati sporazum/);
  const missing = renderTalks('&offer=99&ministryFrom=%2Fsimulations%2F1%2Fstates%2F1%3Ftab%3Drelations%26with%3D2%26filter%3Dwar');
  assert.match(missing, /Ponuda nije dostupna/);
  assert.match(missing, /Nazad na registar/);
  assert.deepEqual(describeUnificationOutcome(RECORD.unifications[0]).reject[1], 'Država 1 i Država 2 ostaju odvojene države.');
});

test('red pošte više ne šalje odgovor iz zasebnog dijaloga', () => {
  const source = readFileSync(src('components/headquarters/OfferDossier.jsx'), 'utf8');
  assert.match(source, /Otvori dosije/);
  assert.doesNotMatch(source, /answerDiplomacyOffer|answerUnificationOffer|Prihvati|Odbij/);
});

test('iz registra se otvara isti dosije i zadržava izabrana država, pretraga i filter', () => {
  const source = '/simulations/1/states/1?tab=relations&with=2&q=Država&filter=war';
  const html = renderInRouter(h(UiStyleProvider, { value: 'komanda' }, h(Workspace, {
    simulationId: '1', stateId: 1, record: { ...RECORD, relations: [{ ...RECORD.relations[0], warIds: [7] }, RECORD.relations[1]] },
    access: ACCESS, canAct: true, handlers: HANDLERS, desk: true
  })), source);
  const link = [...html.matchAll(/href="([^"]+)"[^>]*>Otvori dosije ponude<\/a>/g)][0]?.[1];
  assert.ok(link);
  const params = new URLSearchParams(link.split('?')[1].replaceAll('&amp;', '&'));
  assert.equal(params.get('offer'), '1');
  assert.equal(params.get('ministryFrom'), source);
});

test('odabrana poruka po povratku ostaje u adresi i kada igrač odabere drugu poruku', async (t) => {
  const Queue = load('components/headquarters/InboundMailQueue.jsx').default;
  const items = ['Prva', 'Druga'].map((title, index) => ({
    id: `offer-${index + 1}`, title, type: 'treaty_offer', offerId: index + 1, toStateId: 1,
    fromName: `Pošiljalac ${index + 1}`, toName: 'Primalac', deadlineTurn: 11, summary: `Sažetak ponude ${index + 1}`
  }));
  const view = await mount(h(Queue, { simulationId: 1, summary: { incomingMail: items }, turnNumber: 10 }),
    { path: '/simulations/1?posta=offer-1' });
  t.after(view.unmount);
  const first = findButton(document.body, 'Prva');
  const second = findButton(document.body, 'Druga');
  assert.equal(first.getAttribute('aria-current'), 'true');
  assert.match(document.body.textContent, /Sažetak ponude 1/);
  assert.equal(document.body.textContent.match(/Pošiljalac 1/g)?.length, 1);
  await click(second);
  assert.equal(first.hasAttribute('aria-current'), false);
  assert.equal(second.getAttribute('aria-current'), 'true');
  assert.match(document.body.textContent, /Sažetak ponude 2/);
  assert.doesNotMatch(document.body.textContent, /Sažetak ponude 1/);
  assert.equal(view.location.search, '?posta=offer-2');
  const link = findButton(document.body, 'Otvori dosije');
  const params = new URLSearchParams(link.getAttribute('href').split('?')[1]);
  assert.equal(params.get('ministryFrom'), '/simulations/1?posta=offer-2');
});

test('pošta dijeli stil reda s Pregovorima i prati povratak na postojeći prikaz', async (t) => {
  const Queue = load('components/headquarters/InboundMailQueue.jsx').default;
  const { setModuleView, CLASSIC_VIEW, KOMANDA_VIEW } = load('utils/uiModules.js');
  const item = {
    id: 'unification-4', title: 'Ujedinjenje', type: 'unification', unificationId: 4, toStateId: 1,
    fromName: 'Država 2', toName: 'Država 1', deadlineTurn: 12, summary: 'Država 2 nudi ujedinjenje sa Država 1'
  };
  t.after(() => setModuleView('relations', KOMANDA_VIEW));

  for (const [style, expected] of [[KOMANDA_VIEW, 'komanda'], [CLASSIC_VIEW, null]]) {
    setModuleView('relations', style);
    const view = await mount(h(Queue, { simulationId: 1, summary: { incomingMail: [item] }, turnNumber: 10 }),
      { path: '/simulations/1?posta=unification-4' });
    try {
      const modal = document.body.querySelector('.ui-modal-backdrop');
      assert.equal(modal.getAttribute('data-ui-style'), expected);
      assert.equal(Boolean(modal.querySelector('.ks-talk-rows')), style === KOMANDA_VIEW);
      assert.match(modal.textContent, /Država koja se pripaja prestaje da postoji/);
      assert.doesNotMatch(modal.textContent, /nudi ujedinjenje sa/);
    } finally {
      await view.unmount();
    }
  }
});

test('potvrđeno ujedinjenje zadržava isti predmet i povratak u poštu na državi nasljednici', async (t) => {
  const Tab = load('components/diplomacy/StateRelationsTab.jsx').default;
  const { ConfirmProvider } = load('components/ui/ConfirmProvider.jsx');
  const { Routes, Route, useParams } = requireFrontend('react-router-dom');
  const originalFetch = globalThis.fetch;
  const answer = holdFetch();
  const Home = () => 'Pošta na Središtu';
  const State = () => h(Tab, useParams());
  const routes = h(Routes, null,
    h(Route, { path: '/simulations/:simulationId', element: h(Home) }),
    h(Route, { path: '/simulations/:simulationId/states/:stateId', element: h(State) })
  );
  const from = '/simulations/1?posta=unification-4';
  const view = await mount(h(UiStyleProvider, { value: 'komanda' }, h(ConfirmProvider, null, routes)),
    { path: '/simulations/1/states/1?tab=relations&panel=talks&unification=4&ministryFrom=' + encodeURIComponent(from) });
  t.after(async () => { await view.unmount(); globalThis.fetch = originalFetch; });
  await answer('GET', '/diplomacy/states/1', { data: RECORD });
  await click(findButton(view.container, 'Prihvati ujedinjenje'));
  assert.equal(view.location.pathname, '/simulations/1/states/1');
  await click(findButton(document.body, 'Ujedini'));
  await answer('POST', '/diplomacy/unifications/4/accept', { data: {} });
  assert.equal(view.location.pathname, '/simulations/1/states/2');
  const query = new URLSearchParams(view.location.search);
  assert.equal(query.get('unification'), '4');
  assert.equal(query.get('ministryFrom'), from);
  await answer('GET', '/diplomacy/states/2', { data: {
    ...RECORD, state: { id: 2, name: 'Država 2', reputation: 77 },
    unifications: [{ ...RECORD.unifications[0], status: 'accepted' }]
  } });
  assert.match(view.container.textContent, /Prihvaćena/);
  await click(findButton(view.container, 'Nazad na poštu'));
  assert.equal(view.location.pathname + view.location.search, from);
});

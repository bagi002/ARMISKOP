import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from './frontendRenderHarness.js';

const src = (path) => fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url));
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
  const { mailOfferHref, mailReturnHref, ministryReturnPath, dossierReturnLabel } = await import('../../frontend/src/utils/diplomacyNavigationUi.js');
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

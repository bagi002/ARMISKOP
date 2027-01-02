import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1542 (Issue #1169): članici i njenoj konfederaciji ekran ne nudi međusobne sporazume i kaže zašto.
const frontend = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const render = (path, props) => renderInRouter(React.createElement(frontend(`components/${path}.jsx`).default, props));
const { resolveForeignStep } = frontend('utils/foreignStateUi.js');
const { requestBlocker } = frontend('utils/kinRequestUi.js');

const REASON = 'Republika je članica konfederacije Savez: njihov odnos uređuju prava i obaveze u konfederaciji, a ne sporazumi.';
const denied = { non_aggression: REASON, passage: REASON, alliance: REASON, trade: REASON };
const LIMITS = { summary: null, denials: { 2: denied }, internalStateIds: [2] };
const access = { usesSeats: true, ownsState: (id) => id === 1 };
const row = (stateId, confederationLink) => ({
  stateId, name: `Država ${stateId}`, value: 20, level: 'neutral', levelLabel: 'Neutralan', change: 0, treaties: [], warIds: [], tags: [], badges: [],
  awaitingCount: 0, sentCount: 0, embassy: null, hostedEmbassy: null, embassyBlocker: null, confederationLink
});
const dossier = (selected, section) => render('diplomacy/relations/RelationDossier', {
  simulationId: 1, stateId: 1, row: selected, section, canAct: true, kin: {}, steps: [],
  data: { turnNumber: 3, diplomacyLimits: LIMITS, pairEvents: [], offers: [], unifications: [] },
  context: { names: new Map(), cityNames: new Map(), access, busy: false }
});

test('dosije konfederacije nema „Ponudi sporazum“, a odjeljak Sporazumi objašnjava i vodi na prava', () => {
  for (const section of ['relation', 'treaties', 'history']) {
    assert.doesNotMatch(dossier(row(2, 'parent'), section), /Ponudi sporazum/, section);
    assert.equal(dossier(row(3, null), section).match(/Ponudi sporazum/g)?.length, 1, `nezavisna država, ${section}`);
  }
  const html = dossier(row(2, 'parent'), 'treaties');
  assert.ok(html.includes(REASON));
  assert.match(html, /Naša prava i doprinos/);
  assert.doesNotMatch(html, /Još nije sklopljeno/);
  assert.match(dossier(row(2, 'member'), 'treaties'), /Uslovi i zahtjevi ove članice/);
  assert.match(dossier(row(3, 'sibling'), 'treaties'), /Još nije sklopljeno/);
});

test('obrazac ponude ne nudi konfederaciju kao drugu državu', () => {
  const states = [1, 2, 3].map((id) => ({ id, name: `Država ${id}` }));
  const html = render('diplomacy/relations/TreatyOfferDeskForm', { stateId: 1, states, limits: LIMITS, initialTargetId: 3 });
  assert.match(html, /Država 3/);
  assert.doesNotMatch(html, /Država 2/);
});

test('stranica druge države: bez prijedloga sporazuma, sa razlogom', () => {
  const step = resolveForeignStep(row(2, 'member'), { limits: LIMITS });
  assert.deepEqual(step, { kind: 'none', text: REASON });
  const record = { state: { id: 1 }, states: [], formerStates: [], pairEvents: [], unificationOptions: [], diplomacyLimits: LIMITS };
  const page = (selected) => render('state/foreign/ForeignRelationSection', { simulationId: 1, row: selected, diplomacy: { record }, access, history: [] });
  assert.ok(page(row(2, 'member')).includes(REASON));
  assert.doesNotMatch(page(row(2, 'member')), /sporazum</i);
  assert.match(page(row(3, null)), /Ponudi trgovinu/);
});

test('zahtjev stvorenoj državi za savez ima isti razlog', () => {
  const option = { requestedThisTurn: [], hasAlliance: false, allianceBlocker: REASON, civilBalance: 1 };
  assert.equal(requestBlocker(option, { kind: 'alliance' }), REASON);
  assert.equal(requestBlocker({ ...option, allianceBlocker: null }, { kind: 'alliance' }), null);
});

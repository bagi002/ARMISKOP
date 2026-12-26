import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1498 (Issue #1120): umjesto „slijedi / ne slijedi" ekran KF i ekran republike pokazuju procenat ispunjenja.
const load = (name) => loadFrontendModule(path.join(fileURLToPath(new URL('../../../frontend/src/', import.meta.url)), name));
const { ToastProvider } = load('components/ui/index.js');
const rows = [
  { key: 'infrastructure', name: 'infrastruktura', current: 18, recommended: 21, delta: 3 },
  { key: 'military', name: 'vojska', current: 32, recommended: 23, delta: -9 }
];
const uptake = { will: 58, text: 'Vlada želi da prati 58% preporuke KF Savez (stav i odnos prema KF); u ratu se Vojska ne smanjuje.' };
const latest = {
  id: 5, memberName: 'Prva', status: 'confirmed', createdTurn: 4, pots: ['infrastructure'], rows, kfCuts: { cuts: [] }, superseded: false, uptake,
  fulfilment: { percent: 50, detail: 'infrastruktura 15% → 18% (preporuka 21%)', final: false, turn: 8, waiting: false }
};
const shares = { military: 32, education: 15, industry: 20, infrastructure: 18, foreign: 15 };
const member = (stateId, name, extra) => ({ stateId, name, contributionPercent: 60, memberDelegated: 0.4, shares, recommendedPots: ['industry'], blockedReason: null, latest: null, ...extra });

async function open(t, component, data, props) {
  const previous = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ data }));
  const view = await mount(React.createElement(ToastProvider, null, React.createElement(load(component).default, { simulationId: 3, stateId: 1, ...props })));
  t.after(async () => { await view.unmount(); globalThis.fetch = previous; });
  return view.container;
}

test('KF u listi i kod republike vidi procenat, kase i odluku vlade', async (t) => {
  const history = [
    { ...latest, id: 4, createdTurn: 0, fulfilment: { percent: 20, detail: '', final: true, turn: 4 } },
    { ...latest, id: 3, createdTurn: 0, superseded: true, fulfilment: null }
  ];
  const container = await open(t, 'components/state/ConfederationBudgetRequestsCard.jsx', { members: [member(2, 'Prva', { latest }), member(3, 'Druga')], history });
  const cells = [...container.querySelector('.ks-kf-rec-list').querySelectorAll('.ks-kf-fulfilment')].map((node) => node.textContent);
  assert.deepEqual(cells, ['50%', '—']);
  const panel = container.querySelector('.ks-kf-rec-latest').textContent;
  assert.match(panel, /Republika ispunjava: ?50%infrastruktura 15% → 18% \(preporuka 21%\) · konačna ocjena u potezu 8/);
  assert.match(panel, /Vlada želi da prati 58% preporuke/);
  await click(findButton(container, 'Poslate preporuke'));
  const sent = [...container.querySelector('.budget-request-history').querySelectorAll('.ks-kf-fulfilment')].map((node) => node.textContent);
  assert.match(sent[0], /^20%ocjena u potezu 4$/);
  assert.match(sent[1], /^Zamijenjena/);
  assert.doesNotMatch(container.textContent, /[Ss]lijedi/);
});

test('republika vidi isti procenat i razlog svoje vlade', async (t) => {
  const card = 'components/state/ConfederationBudgetRecommendationCard.jsx';
  const container = await open(t, card, { turnNumber: 5, recommendation: { ...latest, confederationName: 'Savez', active: true, validUntilTurn: 12, contributionPercent: 60 } });
  assert.match(container.textContent, /prati koliko želi i može, bez posljedica na odnos/);
  assert.match(container.querySelector('.budget-recommendation-check').textContent, /Republika ispunjava: ?50%/);
  assert.equal(container.querySelector('.ks-kf-fulfilment').querySelector('svg').getAttribute('aria-label'), 'Ispunjenje preporuke: 50%');
  assert.match(container.textContent, /u ratu se Vojska ne smanjuje/);
  assertSameNode(findButton(container, 'Prihvati'), null);
});

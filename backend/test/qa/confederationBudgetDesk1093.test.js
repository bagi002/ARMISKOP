import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1478 (Issue #1093): konkretna raspodjela budžeta jednoj republici ili svima, i jasan razlog kad se ne može poslati.
const load = (name) => loadFrontendModule(path.join(fileURLToPath(new URL('../../../frontend/src/', import.meta.url)), name));
const Card = load('components/state/ConfederationBudgetRequestsCard.jsx').default;
const { ToastProvider } = load('components/ui/index.js');
const shares = { military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15 };
const member = (stateId, name, extra = {}) => ({ stateId, name, contributionPercent: 60, memberDelegated: 0.4, shares, recommendedPots: ['industry'], blockedReason: null, latest: null, ...extra });
const poor = member(9, 'Bez Budžeta', { contributionPercent: 100, memberDelegated: 0, blockedReason: 'Republika daje KF bar 85% prihoda, pa nema šta da preuzme.' });

async function open(t, members) {
  const sent = [];
  const previous = globalThis.fetch;
  globalThis.fetch = async (_url, request = {}) => {
    if (request.method === 'POST') sent.push(JSON.parse(request.body));
    return new Response(JSON.stringify({ data: { members, history: [], message: 'Poslato.' } }));
  };
  const view = await mount(React.createElement(ToastProvider, null, React.createElement(Card, { simulationId: 3, stateId: 1 })));
  t.after(async () => { await view.unmount(); globalThis.fetch = previous; });
  return { view, sent };
}

test('jedna republika: brzi izbor mijenja procente i šalje tačno njih', async (t) => {
  const { view, sent } = await open(t, [poor, member(2, 'Prva')]);
  assert.match(view.container.querySelector('.ks-kf-rec-detail').textContent, /Prva/, 'prvo se otvara republika koja može dobiti preporuku');
  await click(findButton(view.container, '+10% Fabrike'));
  await click(findButton(view.container, 'Pošalji: Prva'));
  assert.equal(sent[0].memberStateId, 2);
  assert.equal(sent[0].targetShares.industry, 30);
  assert.equal(Object.values(sent[0].targetShares).reduce((sum, value) => sum + value, 0), 100);
});

test('sve republike odmah vide iste procente i jedno slanje', async (t) => {
  const { view, sent } = await open(t, [poor, member(2, 'Prva'), member(3, 'Druga')]);
  await click(findButton(view.container, 'Svim republikama'));
  const panel = view.container.querySelector('.ks-kf-bulk-panel');
  assert.match(panel.textContent, /Dobijaju: Prva, Druga/);
  assert.match(panel.textContent, /Bez preporuke: Bez Budžeta \(nema svoj budžet\)/);
  await click(findButton(panel, 'Po 20%'));
  await click(findButton(view.container, 'Pošalji republikama (2)'));
  assert.equal(sent[0].sendToAll, true);
  assert.deepEqual(sent[0].targetShares, { military: 20, education: 20, industry: 20, infrastructure: 20, foreign: 20 });
});

test('republika bez svog budžeta kaže zašto i vodi na doprinose', async (t) => {
  const { view } = await open(t, [poor]);
  assert.match(view.container.querySelector('.ks-kf-rec-notice').textContent, /Daje KF 100% prihoda.*najviše 85%/);
  assert.match(findButton(view.container, 'Promijeni doprinos').getAttribute('href'), /kfEconomy=contributions&kfMember=9/);
  assertSameNode(findButton(view.container, 'Pošalji:'), null);
});

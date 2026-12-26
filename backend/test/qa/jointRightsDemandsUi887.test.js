import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// REQ-SW-1410 (Issue #887): uporedna tabela, izuzetak, kontraponuda, ukupna posljedica i jedno slanje.
const load = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const { buildAnswerPayload, buildDemandRows, describeJointTitle, summarizeAnswers } = load('utils/jointDemandUi.js');
const Dossier = load('components/government/JointDemandDossier.jsx').default;
const Bar = load('components/government/PendingDecisionsBar.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { Simulate } = requireFrontend('react-dom/test-utils');
const h = React.createElement;
const body = () => globalThis.document.body;
const rights = { contributionPercent: 94, unAllowed: false, armyAllowed: true, armyLimit: null, universityControl: 'federal', foreignAutonomy: 'none' };
const demand = (id, memberName, payload = {}) => ({
  id, kind: 'confederation_rights_demand', stateId: 30, stateName: 'FNRJ', createdTurn: 28, expiresTurn: 29, post: 'foreign', optionKey: 'foreign.consent',
  summary: `${memberName} traži doprinos`, payload: { memberId: id * 10, memberName, contributionPercent: 91, currentContributionPercent: 94, rules: null, ...payload }
});
const decisions = [demand(1, 'NR Srbija'), demand(2, 'NR Hrvatska'), demand(3, 'NR Makedonija', { rules: { unAllowed: true } })];
const demands = decisions.map(({ id }) => ({ decisionId: id, rights, relation: id === 1 ? -4 : 12, grossIncome: 1000 }));

test('red poredi važeće i traženo, označava izuzetak i računa ukupnu posljedicu', () => {
  const rows = buildDemandRows(decisions, demands);
  assert.deepEqual(rows.map((row) => [row.current, row.requested, row.rights.length, row.isDifferent]), [[94, 91, 0, false], [94, 91, 0, false], [94, 91, 1, true]]);
  assert.equal(describeJointTitle(rows), 'Republike traže doprinos 91%');
  assert.equal(describeJointTitle(buildDemandRows([decisions[0], demand(4, 'NR BiH', { contributionPercent: 80 })])), 'Zahtjevi republika: 2');
  const draft = { 1: { answer: 'confirm', percent: '91' }, 2: { answer: 'counter', percent: '92' }, 3: { answer: 'reject', percent: '91' } };
  assert.deepEqual(summarizeAnswers(rows, draft), { ready: 3, invalid: 0, open: 0, unhappy: 1, income: -50 });
  assert.deepEqual(buildAnswerPayload(rows, draft), [
    { decisionId: 1, answer: 'confirm' }, { decisionId: 2, answer: 'confirm', contributionPercent: 92 }, { decisionId: 3, answer: 'reject' }
  ]);
  assert.deepEqual(summarizeAnswers(rows, { 1: { answer: 'counter', percent: '' } }), { ready: 0, invalid: 1, open: 2, unhappy: 0, income: 0 });
});

async function open(t) {
  const answer = holdFetch();
  const resolved = [];
  const view = await mount(h(MultiplayerProvider, { simulationId: 12 },
    h(Dossier, { simulationId: 12, decisions, position: 1, total: 1, onResolved: (ids) => resolved.push(ids), onClose() {} })));
  t.after(() => view.unmount());
  await answer('GET', '/rights-demands', { data: { demands } });
  return { answer, resolved, modal: () => body().querySelector('.joint-demand-modal') };
}
const choose = (select, value) => React.act(async () => Simulate.change(select, { target: { value } }));

test('„Odbij sve“ pa izuzetak šalje jedan zahtjev, a dvostruki klik ne šalje drugi', async (t) => {
  const { answer, resolved, modal } = await open(t);
  assert.match(modal().textContent, /Drugačiji zahtjev/);
  await click(findButton(modal(), 'Odbij sve'));
  await choose(modal().querySelectorAll('select')[2], 'confirm');
  assert.match(modal().textContent, /Nezadovoljne republike2/);
  const sent = [];
  const fetchHeld = globalThis.fetch;
  globalThis.fetch = (url, options) => { if (options?.method === 'POST') sent.push(JSON.parse(options.body)); return fetchHeld(url, options); };
  const send = findButton(modal(), 'Pošalji odgovore (3)');
  await React.act(async () => { Simulate.click(send); Simulate.click(send); });
  assert.deepEqual(sent, [{ answers: [{ decisionId: 1, answer: 'reject' }, { decisionId: 2, answer: 'reject' }, { decisionId: 3, answer: 'confirm' }] }]);
  await answer('POST', '/rights-demands/answers', { data: { results: [1, 2, 3].map((decisionId) => ({ decisionId, status: 'answered', isOpen: false, message: null })) } });
  assert.deepEqual(resolved, [[1, 2, 3]]);
});

test('greška stoji uz svoju republiku, a riješene se predaju pri zatvaranju', async (t) => {
  const { answer, resolved, modal } = await open(t);
  await click(findButton(modal(), 'Prihvati sve'));
  await click(findButton(modal(), 'Pošalji odgovore (3)'));
  await answer('POST', '/rights-demands/answers', { data: { results: [
    { decisionId: 1, status: 'answered', isOpen: false, message: 'Odnos +3.' }, { decisionId: 2, status: 'failed', isOpen: true, message: 'Odgovor nije sačuvan.' },
    { decisionId: 3, status: 'answered', isOpen: false, message: null }
  ] } });
  assert.deepEqual(resolved, []);
  const row = modal().querySelector('tbody').querySelectorAll('tr')[1];
  assert.match(row.textContent, /NR Hrvatska.*Odgovor nije sačuvan/);
  assert.equal(modal().querySelectorAll('select').length, 1, 'samo neuspio red ostaje za ponovno slanje');
  assert.ok(findButton(modal(), 'Pošalji odgovore (1)'));
  await click(modal().querySelector('.ui-modal-close'));
  assert.deepEqual(resolved, [[1, 3]]);
});

test('Vlada pokazuje jednu karticu koja otvara zajednički prozor, a posmatrač nema dugme', async (t) => {
  const record = { pendingDecisions: [...decisions, { ...demand(9, 'Banka'), kind: 'credit_offer' }], turnNumber: 28 };
  const opened = [];
  const previous = globalThis.dispatchEvent;
  globalThis.dispatchEvent = (event) => opened.push(event.detail.decisionId);
  t.after(() => { globalThis.dispatchEvent = previous; });
  const view = await mount(h(Bar, { simulationId: 12, stateId: 30, record, canEdit: true }));
  assert.match(view.container.textContent, /Čeka tebe · 2/);
  await click(findButton(view.container, 'Uporedi i odgovori'));
  assert.deepEqual(opened, [1]);
  await view.unmount();
  const readOnly = await mount(h(Bar, { simulationId: 12, stateId: 30, record, canEdit: false }));
  assert.ok(!findButton(readOnly.container, 'Uporedi i odgovori'));
  await readOnly.unmount();
});

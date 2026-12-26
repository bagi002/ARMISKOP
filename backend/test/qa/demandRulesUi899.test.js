import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// Trajna pravila iz odluke i na spisku (REQ-SW-1444, Issue #899).
const load = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const { buildRuleReportRows, draftFromAnswers, validateRuleDraft } = load('utils/demandRulesUi.js');
const { buildReportView } = load('utils/turnReport/turnReportView.js');
const Dossier = load('components/government/JointDemandDossier.jsx').default;
const Card = load('components/state/DemandRulesCard.jsx').default;
const { ReportRules } = load('components/turnReport/ReportTasks.jsx');
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { ToastProvider } = load('components/ui/index.js');
const { Simulate } = requireFrontend('react-dom/test-utils');
const h = React.createElement;
const MEMBERS = [{ id: 10, name: 'NR Srbija' }, { id: 20, name: 'NR Hrvatska' }];
const demand = (id, memberName) => ({
  id, kind: 'confederation_rights_demand', stateId: 30, stateName: 'FNRJ', createdTurn: 28, expiresTurn: 29, post: 'foreign', optionKey: 'foreign.consent',
  summary: `${memberName} traži doprinos`, payload: { memberId: id * 10, memberName, contributionPercent: 91, currentContributionPercent: 94, rules: null }
});

function serve(t, rules = []) {
  const before = globalThis.fetch;
  const posts = [];
  let state = rules;
  globalThis.fetch = async (url, options) => {
    const path = new URL(url).pathname;
    if (options?.method === 'POST') {
      const body = JSON.parse(options.body);
      posts.push([path.split('/government/')[1], body]);
      if (path.endsWith('/active')) state = state.map((rule) => ({ ...rule, isActive: body.isActive }));
      else if (path.endsWith('/remove')) state = [];
      else state = [{ id: 1, memberId: null, memberName: null, isActive: true, ...body }];
    }
    const data = path.includes('/demand-rules') ? { rules: state, members: MEMBERS } : path.endsWith('/rights-demands') ? { demands: [] } : { players: [], proposals: [] };
    return new Response(JSON.stringify({ data }));
  };
  t.after(() => { globalThis.fetch = before; });
  return posts;
}
const render = async (t, element) => {
  const view = await mount(h(MultiplayerProvider, { simulationId: 899 }, h(ToastProvider, null, element)));
  t.after(() => view.unmount());
  return view;
};
const choose = (select, value) => React.act(async () => Simulate.change(select, { target: { value } }));

test('nacrt pravila ponavlja odgovor iz odluke', () => {
  const row = (memberId, answer, requested = 91, percent = '91') => ({ memberId, answer, requested, percent });
  const pick = (answers) => { const { thresholdPercent, below, memberIds, asksWhenCold } = draftFromAnswers(answers); return [thresholdPercent, below, memberIds, asksWhenCold]; };
  assert.deepEqual(pick([row(1, 'reject'), row(2, 'reject', 90)]), ['92', 'reject', null, true]);
  assert.deepEqual(pick([row(1, 'confirm'), row(2, 'confirm', 90)]), ['90', 'ask', null, true]);
  assert.deepEqual(pick([row(1, 'counter', 91, '93'), row(2, '')]), ['93', 'counter', [1], true]);
  assert.deepEqual(pick([row(1, 'reject'), row(2, 'confirm')]), ['92', 'reject', null, true], 'mješovit odgovor kreće od odbijanja');
  assert.deepEqual(pick([row(1, 'reject', 100)])[0], '100');
  assert.equal(validateRuleDraft({ ...draftFromAnswers([]), memberIds: [] }), 'Izaberi bar jednu republiku.');
});

test('izvještaj poteza kaže šta je pravilo odgovorilo i s kojom posljedicom', async (t) => {
  const answers = [
    { memberName: 'NR Srbija', answer: 'reject', contributionPercent: null, relationDelta: -6 }, { memberName: 'NR Hrvatska', answer: 'reject', contributionPercent: null, relationDelta: -6 },
    { memberName: 'NR Slovenija', answer: 'counter', contributionPercent: 92, relationDelta: 3 }, { memberName: 'NR Makedonija', answer: 'failed', contributionPercent: 92, relationDelta: 0 }
  ];
  const rows = buildRuleReportRows(answers);
  assert.deepEqual(rows.map((row) => row.title), ['Pravilo je odbilo 2 zahtjeva', 'Pravilo je ponudilo doprinos 92% na 1 zahtjev', 'Pravilo nije sprovedeno za 1 zahtjev']);
  assert.equal(rows[0].detail, 'NR Srbija, NR Hrvatska. Odnos −6 sa svakom.');
  const report = { turnNumber: 5, states: [{ id: 1, name: 'FNRJ', cash: null, spent: [], expired: [], metrics: null }], chronicle: null };
  assert.deepEqual(buildReportView(report).rules, [], 'stari izvještaj nema pravila');
  serve(t);
  assert.equal((await render(t, h(ReportRules, { rows: [] }))).container.textContent, '');
});

test('iz odluke: pravilo se čuva sa pragom koji igrač promijeni, a odluka ostaje otvorena', async (t) => {
  const posts = serve(t);
  await render(t, h(Dossier, { simulationId: 899, decisions: [demand(1, 'NR Srbija'), demand(2, 'NR Hrvatska')], position: 1, total: 1, onResolved() { assert.fail('odluka nije poslata'); }, onClose() {} }));
  const modal = document.body.querySelector('.joint-demand-modal');
  await click(findButton(modal, 'Odbij sve'));
  await click(findButton(modal, 'Ubuduće odgovaraj ovako…'));
  assert.match(modal.textContent, /Doprinos 92% ili više: prihvati; ispod 92%: odbij\. Pitaj me kad je odnos ispod 0/);
  const threshold = modal.querySelector('.demand-rule-form').querySelector('input[type="number"]');
  await choose(threshold, '');
  assert.ok(findButton(modal, 'Sačuvaj pravilo').hasAttribute('disabled'));
  await choose(threshold, '93');
  await click(findButton(modal, 'Sačuvaj pravilo'));
  assert.deepEqual(posts, [['demand-rules', { thresholdPercent: 93, above: 'confirm', below: 'reject', asksWhenCold: true, memberIds: null }]]);
  assertSameNode(modal.querySelector('.demand-rule-form'), null);
});

test('spisak: bez pravila nudi dodavanje, a postojeće se gasi jednim klikom', async (t) => {
  const rule = { id: 4, memberId: 10, memberName: 'NR Srbija', thresholdPercent: 92, above: 'confirm', below: 'reject', asksWhenCold: true, isActive: true };
  const posts = serve(t, [rule]);
  const view = await render(t, h(Card, { simulationId: 899, stateId: 30 }));
  assert.match(view.container.textContent, /NR Srbija.*Uključeno/);
  await click(view.container.querySelector('[aria-label="Ugasi pravilo: NR Srbija"]'));
  assert.deepEqual(posts, [['demand-rules/4/active', { isActive: false }]]);
  assert.match(view.container.textContent, /Ugašeno/);
  await click(view.container.querySelector('[aria-label="Obriši pravilo: NR Srbija"]'));
  assert.match(view.container.textContent, /Nema trajnih pravila/);
  await click(findButton(view.container, 'Dodaj pravilo'));
  assert.ok(findButton(view.container, 'Sačuvaj pravilo'));
});

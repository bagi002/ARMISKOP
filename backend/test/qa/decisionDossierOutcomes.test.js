import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule } from '../helpers/frontendDomHarness.js';
import { renderInRouter } from '../helpers/frontendRenderHarness.js';

// Issue #849 (REQ-SW-1343): dosije depeše prikazuje poređenje i prednosti/mane prihvatanja i odbijanja.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { buildDecisionOutcomes } = load('utils/pendingDecisionOutcomesUi.js');
const DecisionOutcomesPanel = load('components/government/DecisionOutcomesPanel.jsx').default;
const h = React.createElement;

test('zahtjev republike za prava/doprinos prikazuje tačnu razliku i stvarne efekte na odnos', () => {
  const decision = {
    kind: 'confederation_rights_demand',
    payload: { memberName: 'NR Slovenija', currentContributionPercent: 100, contributionPercent: 94, rules: null }
  };
  const outcomes = buildDecisionOutcomes(decision);
  assert.ok(outcomes);
  assert.deepEqual(outcomes.comparison, [{ label: 'Doprinos u kasu KF', from: '100%', to: '94%', note: '−6 p.p.' }]);
  assert.match(outcomes.accept.pros.join(' '), /\+3/);
  assert.match(outcomes.accept.cons.join(' '), /−6 p\.p\./);
  assert.match(outcomes.reject.pros.join(' '), /100%/);
  assert.match(outcomes.reject.cons.join(' '), /−6/);
  assert.match(outcomes.counterNote, /Kontra:/);

  const html = renderInRouter(h(DecisionOutcomesPanel, { outcomes }));
  assert.match(html, /100%.*→.*94%.*−6 p\.p\./);
  assert.match(html, /Ako prihvatiš/);
  assert.match(html, /Ako odbiješ/);
  assert.match(html, /ks-outcome-mark/);
});

test('kredit prikazuje uslove kredita, a obavještenja koja se samo čitaju nemaju blok prednosti/mana', () => {
  const credit = buildDecisionOutcomes({
    kind: 'credit_request',
    payload: { amount: 50000, interestPercent: 5, installmentCount: 4 }
  });
  assert.ok(credit.comparison.length === 1);
  assert.match(credit.comparison[0].note, /kamata 5%.*4 rata/);
  assert.equal(buildDecisionOutcomes({ kind: 'confederation_rights_answer' }), null);
  assert.equal(buildDecisionOutcomes({ kind: 'treaty_offer_answer' }), null);
  assert.equal(buildDecisionOutcomes({ kind: 'confederation_budget_request' }), null);
});

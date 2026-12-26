import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGET_REQUEST_RULES_NOTE, buildMemberDrafts, describeFulfilment,
  describeKfCutChips, describeMemberResors, describeRecommendationChanges, formatShareDelta,
  shortBlockedLabel, summarizeBulkRecipients
} from '../../../frontend/src/utils/confederationBudgetRequestUi.js';
import { averageShares, describeDraftBlocker, focusShares } from '../../../frontend/src/utils/budgetShareDraftUi.js';

// Issue #351: citljiv prikaz preporuke KF (REQ-SW-878, REQ-SW-880).
test('smanjenja KF i promjene raspodjele kao kratke oznake', () => {
  assert.deepEqual(describeKfCutChips({ cuts: [{ pot: 'infrastructure', percent: 75 }, { pot: 'education', percent: 40 }] }).map((chip) => chip.label),
    ['Infrastruktura −75%', 'Obrazovanje −40%']);
  assert.deepEqual(describeKfCutChips(null), []);
  const rows = [
    { key: 'military', name: 'vojska', current: 35, recommended: 30, delta: -5 },
    { key: 'infrastructure', name: 'infrastruktura', current: 15, recommended: 20, delta: 5 },
    { key: 'foreign', name: 'spoljne obaveze', current: 15, recommended: 15, delta: 0 }
  ];
  assert.equal(describeRecommendationChanges(rows), 'vojska 35→30%, infrastruktura 15→20%');
  assert.equal(describeRecommendationChanges([]), 'bez promjene raspodjele');
  assert.deepEqual([5, -3, 0].map(formatShareDelta), ['+5', '−3', '—']);
});

test('pravila panela: preporuka nije obaveza i nema posljedica na odnos', () => {
  assert.match(BUDGET_REQUEST_RULES_NOTE, /Nije obaveza i nema posljedica na odnos/);
  assert.match(BUDGET_REQUEST_RULES_NOTE, /koliko želi .* i koliko može/);
  assert.doesNotMatch(BUDGET_REQUEST_RULES_NOTE, /odnos \+|slijedi/);
});

test('ispunjenje preporuke je procenat sa rokom ocjene (#1120)', () => {
  const live = (percent, extra = {}) => ({ fulfilment: { percent, detail: 'infrastruktura 15% → 18% (preporuka 21%)', final: false, turn: 8, waiting: false, ...extra } });
  assert.deepEqual(describeFulfilment(live(50)), {
    percent: 50, label: '50%', tone: 'warn', note: 'infrastruktura 15% → 18% (preporuka 21%) · konačna ocjena u potezu 8'
  });
  assert.deepEqual([90, 20].map((percent) => describeFulfilment(live(percent)).tone), ['good', 'bad']);
  assert.match(describeFulfilment(live(0, { waiting: true })).note, /još nije donijela budžet/);
  assert.equal(describeFulfilment(live(0, { waiting: true })).tone, 'waiting', 'tek poslata preporuka nije loša ocjena');
  assert.match(describeFulfilment(live(70, { final: true, turn: 4 })).note, /ocjena u potezu 4$/);
  assert.equal(describeFulfilment({ superseded: true, fulfilment: null }).label, 'Zamijenjena');
  assert.deepEqual([describeFulfilment(null).label, describeFulfilment({ fulfilment: null, checkTurn: 9 }).note], ['—', 'ocjena u potezu 9']);
});

test('nacrt ocekivanih procenata, smjernice i sazetak resora republike (#851)', () => {
  const members = [{
    stateId: 10,
    shares: { military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15 },
    rules: { unAllowed: true, armyAllowed: true, armyLimit: 2000, universityControl: 'guided', foreignAutonomy: 'limited' },
    latest: { note: 'Prioritet željeznica.', rows: [] }
  }];
  const draft = buildMemberDrafts(members)[10];
  assert.deepEqual(draft, { shares: members[0].shares, pots: [], note: 'Prioritet željeznica.' });
  const resors = describeMemberResors(members[0]);
  assert.equal(resors.length, 4);
  assert.match(resors[0].label, /Univerziteti:/);
  assert.match(resors[2].label, /do 2\.000/);
});

test('podjela clanica za masovno slanje istovjetne preporuke (#856)', () => {
  const members = [
    { stateId: 1, name: 'SR BiH', contributionPercent: 60, blockedReason: null },
    { stateId: 2, name: 'SR CG', contributionPercent: 60, blockedReason: 'Republika je već dobila preporuku u ovom potezu.' },
    { stateId: 3, name: 'SR Slo', contributionPercent: 100, blockedReason: 'Republika daje KF bar 85% prihoda, pa nema šta da preuzme.' }
  ];
  const summary = summarizeBulkRecipients(members);
  assert.equal(summary.eligible.length, 1);
  assert.equal(summary.skipped.length, 2);
  assert.equal(shortBlockedLabel(members[0]), 'Može');
  assert.equal(shortBlockedLabel(members[1]), 'Već poslato ovaj potez');
  assert.equal(shortBlockedLabel(members[2]), 'Nema svoj budžet');
});

test('brzi izbor drži zbir 100, a zaključano slanje kaže šta nedostaje (#1093)', () => {
  const shares = { military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15 };
  const focused = focusShares(shares, 'industry');
  assert.equal(focused.industry, 30);
  assert.equal(Object.values(focused).reduce((sum, value) => sum + value, 0), 100);
  assert.equal(Object.values(focusShares({ ...shares, industry: 0 }, 'education')).reduce((sum, value) => sum + value, 0), 100);
  assert.deepEqual(averageShares([{ shares }, { shares: { ...shares, military: 25, education: 25 } }]), { ...shares, military: 30, education: 20 });
  assert.match(describeDraftBlocker({ shares: { ...shares, military: 30 }, pots: ['industry'] }), /rasporedi još 5%/);
  assert.match(describeDraftBlocker({ shares: { ...shares, military: 40 }, pots: ['industry'] }), /smanji za 5%/);
  assert.match(describeDraftBlocker({ shares, pots: [] }), /Označi bar jednu kasu/);
  assert.equal(describeDraftBlocker({ shares, pots: ['industry'] }), '');
});

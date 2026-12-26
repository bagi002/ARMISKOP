import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGET_REQUEST_RULES_NOTE, EQUAL_BULK_SHARES, buildNoteDrafts, buildShareDrafts, describeCompliance,
  describeKfCutChips, describeMemberResors, describeRecommendationChanges, formatShareDelta,
  shortBlockedLabel, summarizeBulkRecipients, validateTargetDraft
} from '../../../frontend/src/utils/confederationBudgetRequestUi.js';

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

test('pravila panela: bez prihvatanja, odbijanja i posljedica na odnos', () => {
  assert.match(BUDGET_REQUEST_RULES_NOTE, /ne prihvata niti odbija/);
  assert.doesNotMatch(BUDGET_REQUEST_RULES_NOTE, /odnos \+|oglusivanje/);
  const compliance = describeCompliance({ status: 'confirmed', compliance: { result: 'fulfilled', baseline: 35, current: 40, target: 41 } });
  assert.equal(compliance.label, 'Slijedi');
  assert.equal(compliance.hint, '35% → 40% (preporuka 41%)');
});

test('nacrt ocekivanih procenata, smjernice i sazetak resora republike (#851)', () => {
  const members = [{
    stateId: 10,
    shares: { military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15 },
    rules: { unAllowed: true, armyAllowed: true, armyLimit: 2000, universityControl: 'guided', foreignAutonomy: 'limited' },
    latest: { note: 'Prioritet željeznica.', rows: [] }
  }];
  const shares = buildShareDrafts(members);
  assert.equal(validateTargetDraft(shares[10]).valid, true);
  assert.equal(validateTargetDraft({ ...shares[10], infrastructure: 25 }).valid, false);
  assert.equal(buildNoteDrafts(members)[10], 'Prioritet željeznica.');
  const resors = describeMemberResors(members[0]);
  assert.equal(resors.length, 4);
  assert.match(resors[0].label, /Univerziteti:/);
  assert.match(resors[2].label, /do 2\.000/);
});

test('podjela clanica za masovno slanje istovjetne preporuke (#856)', () => {
  const members = [
    { stateId: 1, name: 'SR BiH', blockedReason: null },
    { stateId: 2, name: 'SR CG', blockedReason: 'Republika je već dobila preporuku u ovom potezu.' },
    { stateId: 3, name: 'SR Slo', blockedReason: 'Republika daje KF bar 85% prihoda, pa nema šta da preuzme.' }
  ];
  const summary = summarizeBulkRecipients(members);
  assert.equal(summary.eligible.length, 1);
  assert.equal(summary.skipped.length, 2);
  assert.equal(shortBlockedLabel(members[0]), 'Spremna');
  assert.equal(shortBlockedLabel(members[1]), 'Poslata ovaj potez');
  assert.equal(shortBlockedLabel(members[2]), 'Doprinos ≥85%');
  assert.equal(validateTargetDraft(EQUAL_BULK_SHARES).valid, true);
});

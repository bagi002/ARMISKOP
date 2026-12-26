import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveConfederationPolicy } from '../../../shared/confederation/confederationPolicy.js';
import { decideRightsDemand } from '../../../shared/confederation/confederationBalancePolicy.js';
import { previewBudgetConcession } from '../../../shared/confederation/concessionPreview.js';
import { describeOfferPreview } from '../../../frontend/src/utils/memberRightsUi.js';

// Issue #697 (REQ-SW-1312): igrač-članica vidi koliko KF sada prihvata, istom odlukom kao stvarni zahtjev.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-kf-preview-')), 'kf.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { openPlayerRightsProposal } = await import('../../src/services/confederation/rightsProposePulse.js');

await initializeDatabase();

const SFRJ = [{ fromYear: 1945, toYear: 1962, policy: 'central' }, { fromYear: 1963, toYear: 1973, policy: 'selective' }];
const LOYAL_RULES = { unAllowed: false, armyAllowed: false, armyLimit: 0, universityControl: 'federal' };
// Srbija u Balkanici: jaka federacija (powerBias 40), mala želja za nezavisnošću.
const serbia = (relation, year = 1960) => ({
  relation, currentContribution: 100, currentRules: LOYAL_RULES, memberPowerBias: 40, memberIndependenceDesire: 5,
  memberStrength: 60, policy: resolveConfederationPolicy(SFRJ, year)
});
const PARAMS = { confederationRelation: 50 };
const decideAsk = (input, askPercent) => decideRightsDemand({ ...input, request: { contributionPercent: askPercent, rules: null } }, PARAMS);

function assertConsistent(input, preview) {
  if (preview.maxCut > 0) {
    const verdict = decideAsk(input, preview.askPercent);
    assert.equal(verdict.accept, true, verdict.reason);
    assert.equal(verdict.counter.contributionPercent, preview.offeredPercent);
  }
  if (preview.maxCut < 8) assert.equal(decideAsk(input, input.currentContribution - preview.maxCut - 1).accept, false);
}

test('pregled je ista odluka KF: najveći prihvaćen korak prolazi, korak više se odbija', () => {
  for (const relation of [-60, 0, 30, 70, 100]) {
    const input = serbia(relation);
    const preview = previewBudgetConcession(input, PARAMS);
    assertConsistent(input, preview);
  }
  const neutral = previewBudgetConcession(serbia(0), PARAMS);
  assert.ok(neutral.maxCut >= 1 && neutral.maxCut <= 3, `lojalna Srbija uz neutralan odnos dobija mali korak, a ne ${neutral.maxCut}`);
  assert.ok(previewBudgetConcession(serbia(100), PARAMS).maxCut >= neutral.maxCut, 'bolji odnos ne smanjuje ustupak');
});

test('pregled bez ustupka navodi razlog, a doprinos 0% nema šta da smanji', () => {
  const hostile = { ...serbia(-60), currentContribution: 70, policy: resolveConfederationPolicy(SFRJ, 1960) };
  const preview = previewBudgetConcession(hostile, PARAMS);
  if (preview.maxCut === 0) assert.match(preview.reason, /KF/);
  assert.equal(previewBudgetConcession({ ...serbia(0), currentContribution: 0 }, PARAMS).maxCut, 0);
});

test('forma predloga: tekst pregleda i predlog doprinosa', () => {
  const offer = describeOfferPreview({ maxCut: 3, askPercent: 97, offeredPercent: 98, reason: 'mali korak' }, 100);
  assert.equal(offer.suggestedPercent, 97);
  assert.match(offer.text, /do 3 p\.p\..*97%.*98%/);
  const none = describeOfferPreview({ maxCut: 0, askPercent: null, offeredPercent: null, reason: 'KF ne popusta (spremnost KF -40%)' }, 100);
  assert.equal(none.suggestedPercent, 100);
  assert.equal(none.canConcede, false);
  assert.match(none.text, /ni za 1 p\.p\..*spremnost KF -40%/);
  assert.deepEqual(describeOfferPreview(undefined, 88), { text: null, suggestedPercent: 88, canConcede: null });
});

test('Balkanika: predlog igrača Srbije nosi pregled ponude KF koji KF zaista prihvata', async () => {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0m3: 0 }
  });
  const simulationId = Number(simulation.id);
  const serbiaId = Number(simulation.states.find((state) => state.name === 'NR Srbija').id);
  await run('UPDATE simulations SET current_year = 1951, current_month = 1 WHERE id = ?;', [simulationId]);

  const decision = await openPlayerRightsProposal(simulationId, serbiaId);
  const preview = decision.payload.offerPreview;
  assert.ok(preview, 'predlog ima pregled ponude');
  assert.equal(decision.payload.currentContributionPercent, 100);
  assert.ok(preview.maxCut >= 0 && preview.maxCut <= 8);
  const [row] = await all('SELECT kind FROM simulation_pending_decisions WHERE id = ?;', [decision.id]);
  assert.equal(row.kind, 'confederation_rights_propose');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildNextTurnPayload,
  createApprovalDraft,
  resetBattleDraft,
  resolveDraftBattleSummary,
  stepFrontPercent,
  stepLossPercent
} from '../../../frontend/src/utils/battleRoundApprovalUi.js';
import { distributeCategoryLoss } from '../../../frontend/src/utils/battleRoundLossDistributionUi.js';

function line(stackId, category, availableQuantity, proposedLostQuantity, health = 100) {
  return { stackId, category, categoryLabel: category, weaponName: `S${stackId}`, availableQuantity, proposedLostQuantity, health };
}

const proposal = {
  battleId: 7,
  battleName: 'Bitka za prevoj',
  snapshotToken: 'abc12345',
  targetTerritory: 100,
  backlineTerritory: 80,
  frontPositionBefore: 10,
  proposedFrontPositionAfter: 30,
  attacker: { lossLines: [line(1, 'tanks', 10, 2)] },
  defender: { lossLines: [line(2, 'tanks', 6, 3), line(3, 'tanks', 4, 1), line(4, 'artillery', 5, 0)] }
};

test('nacrt pocinje od predloga i prikazuje gubitke po kategorijama', () => {
  const draft = createApprovalDraft([proposal]);
  const summary = resolveDraftBattleSummary(proposal, draft[7]);
  const tanks = summary.categories.find((row) => row.category === 'tanks');

  assert.equal(summary.isAdjusted, false);
  assert.deepEqual(summary.categories.map((row) => row.category), ['tanks', 'artillery']);
  assert.equal(tanks.defender.lost, 4);
  assert.equal(tanks.defender.available, 10);
  assert.equal(summary.categories[1].attacker, null, 'napad nema artiljeriju');
  assert.equal(summary.categories[1].defender.canAdjust, false);
  assert.equal(summary.frontShift, 20);
});

test('korak od 10% menja gubitke kategorije i ne prelazi raspolozivu kolicinu', () => {
  let draft = createApprovalDraft([proposal]);
  draft = stepLossPercent(draft, proposal, 'defender', 'tanks', -10);
  draft = stepLossPercent(draft, proposal, 'defender', 'tanks', -10);

  let tanks = resolveDraftBattleSummary(proposal, draft[7]).categories[0];
  assert.equal(tanks.defender.percent, 80);
  assert.equal(tanks.defender.lost, 3);

  for (let step = 0; step < 40; step += 1) {
    draft = stepLossPercent(draft, proposal, 'defender', 'tanks', 10);
  }

  tanks = resolveDraftBattleSummary(proposal, draft[7]).categories[0];
  assert.equal(tanks.defender.percent, 250, 'najvise do 10/4 predloga');
  assert.equal(tanks.defender.lost, 10);
  assert.equal(resolveDraftBattleSummary(proposal, draft[7]).completionReason, null, 'artiljerija odbrane i dalje postoji');
});

test('procenat pomeraja fronta skalira predlog i ograniceno je ciljem', () => {
  let draft = createApprovalDraft([proposal]);
  draft = stepFrontPercent(draft, proposal, -10);
  assert.equal(resolveDraftBattleSummary(proposal, draft[7]).frontPositionAfter, 28);

  for (let step = 0; step < 60; step += 1) {
    draft = stepFrontPercent(draft, proposal, 10);
  }

  const summary = resolveDraftBattleSummary(proposal, draft[7]);
  assert.equal(summary.frontPercent, 450);
  assert.equal(summary.frontPositionAfter, 100);
  assert.equal(summary.completionReason, 'target_territory_taken');
  assert.equal(resolveDraftBattleSummary(proposal, resetBattleDraft(draft, proposal)[7]).isAdjusted, false);
});

test('payload raspodeljuje procenat kategorije na stackove proporcionalno predlogu', () => {
  let draft = createApprovalDraft([proposal]);
  draft = stepLossPercent(draft, proposal, 'defender', 'tanks', -50);

  const [round] = buildNextTurnPayload([proposal], draft).battleRounds;

  assert.equal(round.frontPositionAfter, 30);
  assert.deepEqual(round.attackerLosses, [{ stackId: 1, lostQuantity: 2 }]);
  assert.deepEqual(round.defenderLosses, [
    { stackId: 2, lostQuantity: 2 },
    { stackId: 3, lostQuantity: 0 },
    { stackId: 4, lostQuantity: 0 }
  ]);
});

test('raspodela preko predloga ide prvo stackovima sa gubicima i postuje kapacitet', () => {
  const lines = [line(1, 'tanks', 3, 2), line(2, 'tanks', 5, 0, 50), line(3, 'tanks', 5, 0, 80)];
  const allocation = distributeCategoryLoss(lines, 7);

  assert.equal(allocation.get(1), 3);
  assert.equal(allocation.get(1) + allocation.get(2) + allocation.get(3), 7);
  assert.ok(allocation.get(2) >= allocation.get(3), 'slabiji stack ima prednost');
});

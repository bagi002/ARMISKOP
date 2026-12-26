import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INDEPENDENCE_AID,
  describeAidPackage,
  isAidEligible,
  resolveAidIntensity,
  resolveMoneyAid,
  resolveWeaponAidQuantity,
  selectReturnedLocals,
  shouldSendVolunteers
} from '../../../shared/diplomacy/independenceAidPolicy.js';
import { all, createConfederation, createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { declareIndependence, respondIndependenceCrisis } = await import('../../src/services/confederation/independenceService.js');
const { insertTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');
const { answerDiplomacyOffer } = await import('../../src/services/diplomacy/diplomacyOfferService.js');
const { addWarParticipantRecords } = await import('../../src/services/simulationWarService.js');
const { withdrawForeignParticipants } = await import('../../src/services/independenceWar/independenceForeignWithdrawalService.js');
const { pickSupport } = await import('../../src/services/independenceWar/independenceAidService.js');
const { loadIndependenceWarRules } = await import('../../src/repositories/independenceWar/independenceWarRulesRepository.js');

test.after(removeTemporaryDatabase);

// Issue #398 (REQ-SW-905..907): trece drzave ne ulaze u rat za nezavisnost, nego salju pomoc.
test('politika pomoci: prag odnosa, umjereni iznosi i dobrovoljci', () => {
  assert.equal(isAidEligible({ relationToRecipient: 39, relationToOpponent: 0 }), false);
  assert.equal(isAidEligible({ relationToRecipient: 60, relationToOpponent: 45 }), false);
  assert.equal(isAidEligible({ relationToRecipient: 60, relationToOpponent: 40 }), true);
  assert.equal(resolveAidIntensity(40), 0);
  assert.equal(resolveAidIntensity(100), 1);
  // 10% slobodne spoljne kase pri odnosu 100; 3 poteza obaveza ostaju.
  assert.equal(resolveMoneyAid({ foreignBalance: 130_000, foreignMandatory: 10_000, intensity: 1 }), 10_000);
  assert.equal(resolveMoneyAid({ foreignBalance: 130_000, foreignMandatory: 10_000, intensity: 0 }), 3_000);
  assert.equal(resolveMoneyAid({ foreignBalance: 20_000, foreignMandatory: 0, intensity: 0 }), 0);
  assert.equal(resolveWeaponAidQuantity(1000, 1), 50);
  assert.equal(resolveWeaponAidQuantity(1000, 0), 20);
  assert.equal(resolveWeaponAidQuantity(10, 1), 0);
  assert.equal(shouldSendVolunteers({ relation: INDEPENDENCE_AID.volunteerRelation, unitCount: 4, alreadySent: false }), true);
  assert.equal(shouldSendVolunteers({ relation: 100, unitCount: 3, alreadySent: false }), false);
  assert.equal(shouldSendVolunteers({ relation: 100, unitCount: 9, alreadySent: true }), false);
  assert.equal(describeAidPackage({ money: 0, weapons: 0 }), '');
});

test('povlacenje vraca samo polja trece drzave koja vise nisu u sukobu', () => {
  const holders = [1, 2, 3, 3, 1, 4];
  const officials = [1, 1, 1, 2, 3, 1];
  const returned = selectReturnedLocals({ holders, officials, stateIds: [3], isStillOpposed: (holder, official) => holder === 3 && official === 2 });
  assert.deepEqual(returned.map((entry) => entry.local), [2, 4]);
});

async function setupSecession(name) {
  const simulationId = await createSimulation(name);
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const croatiaId = await createState(simulationId, 'Hrvatska', 40000);
  const macedoniaId = await createState(simulationId, 'Makedonija', 20000);
  const bulgariaId = await createState(simulationId, 'Bugarska', 30000);
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, croatiaId, macedoniaId]);
  await insertTreaty(simulationId, { kind: 'alliance', stateAId: macedoniaId, stateBId: bulgariaId, startTurn: 0 });
  const declared = await declareIndependence(simulationId, macedoniaId);
  const war = await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' });
  return { simulationId, serbiaId, macedoniaId, bulgariaId, federationId, warId: war.warId };
}

const participant = (warId, stateId) => all('SELECT status, exit_reason FROM simulation_war_participants WHERE war_id = ? AND state_id = ?;', [warId, stateId]);

test('saveznik republike ne ulazi u rat za nezavisnost: poziv zastarijeva bez kazne', async () => {
  const { simulationId, bulgariaId, warId } = await setupSecession('Poziv u rat za nezavisnost');
  const [call] = await all("SELECT id FROM simulation_treaty_offers WHERE war_id = ? AND kind = 'alliance_call' AND to_state_id = ?;", [warId, bulgariaId]);
  assert.ok(call, 'poziv saveznika je poslat pri objavi rata');
  await answerDiplomacyOffer(simulationId, Number(call.id), 'accept');
  const [offer] = await all('SELECT status FROM simulation_treaty_offers WHERE id = ?;', [call.id]);
  assert.equal(offer.status, 'expired');
  assert.deepEqual(await participant(warId, bulgariaId), []);
  const penalties = await all("SELECT id FROM simulation_relation_events WHERE simulation_id = ? AND kind IN ('alliance_refused', 'alliance_joined');", [simulationId]);
  assert.equal(penalties.length, 0);
});

test('treca drzava ne moze rucno uci u rat za nezavisnost, clanica KF moze', async () => {
  const { simulationId, bulgariaId, serbiaId, warId } = await setupSecession('Rucni ulazak');
  await assert.rejects(
    addWarParticipantRecords(simulationId, warId, { side: 'B', participantIds: [bulgariaId] }),
    { code: 'independence_war_foreign_entry' }
  );
  const rules = await loadIndependenceWarRules(simulationId);
  assert.ok(rules.get(warId).allowed.has(serbiaId));
  assert.equal(rules.get(warId).allowed.has(bulgariaId), false);
});

test('treca drzava koja je vec u ratu izlazi bez plijena, a dalje samo pomaze', async () => {
  const { simulationId, bulgariaId, macedoniaId, federationId, warId } = await setupSecession('Bezbjedan prelaz');
  await run(
    `INSERT INTO simulation_war_participants (simulation_id, war_id, state_id, state_name_snapshot, participant_type, side, status,
       joined_turn_number, joined_year, joined_month) VALUES (?, ?, ?, 'Bugarska', 'state', 'B', 'active', 0, 1950, 1);`,
    [simulationId, warId, bulgariaId]
  );
  const result = await withdrawForeignParticipants(simulationId);
  assert.deepEqual(result.withdrawn, [{ warId, stateId: bulgariaId }]);
  assert.deepEqual(await participant(warId, bulgariaId), [{ status: 'exited', exit_reason: 'independence_foreign_withdrawal' }]);
  assert.deepEqual((await withdrawForeignParticipants(simulationId)).withdrawn, []);

  const rules = await loadIndependenceWarRules(simulationId);
  const relationOf = (left, right) => (left === bulgariaId && right === macedoniaId ? 90 : left === bulgariaId && right === federationId ? -30 : 0);
  const pick = pickSupport(rules, bulgariaId, relationOf);
  assert.equal(pick.recipientId, macedoniaId);
  assert.equal(pick.opponentId, federationId);
});

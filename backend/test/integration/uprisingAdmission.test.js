import assert from 'node:assert/strict';
import test from 'node:test';
import {
  all, createConfederation, createSimulation, createState, createWarRecord, removeTemporaryDatabase, run
} from '../helpers/warBattleTestHarness.js';
import {
  decideAdmissionOffer, resolveAdmissionStage, tallyUprisingJoinVotes, UPRISING_INITIATIVE_SUPPORT_MIN
} from '../../../shared/confederation/index.js';

const { insertUprising } = await import('../../src/repositories/simulationUprisingRepository.js');
const { insertCity } = await import('../../src/repositories/simulationCityRepository.js');
const { findConfederationMembership } = await import('../../src/repositories/cabinet/cabinetLookupRepository.js');
const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { listDecisionsByKindSince } = await import('../../src/repositories/government/pendingDecisionRepository.js');
const { admitConfederationMemberRecord } = await import('../../src/services/confederation/confederationMembershipAdminService.js');
const { applyUprisingAdmissionTurn } = await import('../../src/services/confederation/uprisingAdmissionService.js');
const { applyAiStateTurn } = await import('../../src/services/multiplayer/aiStateTurnService.js');

test.after(removeTemporaryDatabase);

test('REQ-SW-806: stepen ponude raste sa uzastopnim odbijanjima, a AI ustanici odgovaraju po pravilima', () => {
  assert.equal(resolveAdmissionStage([]), 'offer');
  assert.equal(resolveAdmissionStage([{ status: 'rejected' }]), 'pressure');
  assert.equal(resolveAdmissionStage([{ status: 'rejected' }, { status: 'expired' }, { status: 'rejected' }]), 'ultimatum');
  assert.equal(resolveAdmissionStage([{ status: 'rejected' }, { status: 'confirmed' }]), 'offer');
  assert.equal(decideAdmissionOffer({ stage: 'offer', wantsToJoin: true }).accept, true);
  assert.equal(decideAdmissionOffer({ stage: 'offer', wantsToJoin: true, atWarWithConfederation: true }).accept, false);
  assert.equal(decideAdmissionOffer({ stage: 'offer', wantsToJoin: false, relation: 40 }).accept, false);
  assert.equal(decideAdmissionOffer({ stage: 'pressure', wantsToJoin: false, relation: 5 }).accept, true);
  assert.equal(decideAdmissionOffer({ stage: 'ultimatum', wantsToJoin: false, relation: -50, confederationPoints: 300, rebelPoints: 100 }).accept, true);
  assert.equal(decideAdmissionOffer({ stage: 'ultimatum', wantsToJoin: false, relation: -50, confederationPoints: 150, rebelPoints: 100 }).accept, false);
});

test('REQ-SW-806: na ponudu konfederacije AI clanica glasa za i uz slabu negativnu podrsku', () => {
  const members = [{ stateId: 1, name: 'A', support: -11 }, { stateId: 2, name: 'B', support: -5 }, { stateId: 3, name: 'C', support: 6 }];
  assert.equal(tallyUprisingJoinVotes(members).passed, false);
  const initiative = tallyUprisingJoinVotes(members, { minSupport: UPRISING_INITIATIVE_SUPPORT_MIN });
  assert.equal(initiative.yes, 3);
  assert.equal(tallyUprisingJoinVotes([{ stateId: 1, name: 'A', support: -40 }], { minSupport: UPRISING_INITIATIVE_SUPPORT_MIN }).passed, false);
});

// Ustanak protiv clanice zavrsen obicnim mirom; druga clanica je bez podrske po REQ-SW-797 (podrska 0).
async function setupPeacefulUprising(name, { wantsToJoin }) {
  const simulationId = await createSimulation(name);
  await run("UPDATE simulations SET mode = 'single_player' WHERE id = ?;", [simulationId]);
  const rebel = await createState(simulationId, 'Krajina', 100);
  const target = await createState(simulationId, 'Republika', 300);
  const otherMember = await createState(simulationId, 'Druga republika', 200);
  const federation = await createConfederation(simulationId, 'Konfederacija', [otherMember]);
  const { wars: [war] } = await createWarRecord(simulationId, { name: 'Ustanak', sideAParticipantIds: [rebel], sideBParticipantIds: [target] });
  const cityId = await insertCity(simulationId, rebel, { name: 'Grad ustanka', cell: 1, isCapital: true, population: 1000, infrastructure: 50 });
  await insertUprising(simulationId, {
    stateId: rebel, targetStateId: target, nationalityId: null, warId: war.id, turnNumber: 0, cityIds: [cityId], cellCount: 1
  });
  await admitConfederationMemberRecord(simulationId, federation, { memberStateId: target });
  await run("UPDATE simulation_wars SET status = 'completed' WHERE id = ?;", [war.id]);
  await run(`INSERT INTO simulation_mandates (simulation_id, state_id, post, option_key, enabled, params_json)
    VALUES (?, ?, 'foreign', 'foreign.confederation', 1, ?);`,
  [simulationId, rebel, JSON.stringify({ joinConfederation: wantsToJoin, contributionPercent: 10 })]);
  return { simulationId, rebel, target, federation };
}

async function advance(simulationId, turnNumber) {
  await run('UPDATE simulations SET current_year = start_year + ?, current_month = 1, turn_number = ? WHERE id = ?;',
    [Math.floor(turnNumber / 4), turnNumber, simulationId]);
}

test('REQ-SW-806: poslije mira konfederacija nudi prijem, AI ustanici prihvataju i clanice ih primaju', async () => {
  const { simulationId, rebel, federation } = await setupPeacefulUprising('Prijem poslije mira', { wantsToJoin: true });
  await advance(simulationId, 12);
  const [sent] = await applyUprisingAdmissionTurn(simulationId);
  assert.deepEqual({ stage: sent.stage, accepted: sent.accepted }, { stage: 'offer', accepted: true });
  const [join] = await listDecisionsByKindSince(simulationId, 'confederation_join', 0);
  assert.equal(join.payload.initiative, true);
  assert.equal(join.stateId, federation);
  assert.equal(Number(join.payload.contributionPercent), 10, 'ustanici nude doprinos iz svog mandata');
  assert.deepEqual(await applyUprisingAdmissionTurn(simulationId), [], 'nema nove ponude dok zahtjev ceka');

  await advance(simulationId, 13);
  await applyAiStateTurn(simulationId);
  const membership = await findConfederationMembership(simulationId, rebel);
  assert.equal(membership?.confederationId, federation);
  // Posebni uslovi prijema ustanicke drzave (REQ-SW-837): doprinos bar 30% i bar prosjek clanica, ne ponuda ustanika.
  assert.equal(Number(membership.contributionPercent), 30);
});

test('REQ-SW-806: odbijena ponuda vodi do pritiska, pa do ultimatuma i povoda za rat', async () => {
  const { simulationId, rebel, federation } = await setupPeacefulUprising('Ultimatum za prijem', { wantsToJoin: false });
  await setRelationValue(simulationId, rebel, federation, -40, 0);
  const stages = [];
  for (const turn of [12, 14, 16, 20]) {
    await advance(simulationId, turn);
    stages.push(...(await applyUprisingAdmissionTurn(simulationId)).map((entry) => `${entry.stage}:${entry.accepted}`));
  }
  assert.deepEqual(stages, ['offer:false', 'pressure:false', 'ultimatum:false']);
  const events = await all("SELECT kind FROM simulation_relation_events WHERE simulation_id = ? AND kind <> 'war_declared' ORDER BY id;", [simulationId]);
  assert.deepEqual(events.map((event) => event.kind), ['confederation_admission_pressure', 'ultimatum_rejected']);
  assert.equal(await findConfederationMembership(simulationId, rebel), null);
});

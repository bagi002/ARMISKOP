import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createConfederation, createSimulation, createState, createWarRecord, getWarDetailRecord,
  removeTemporaryDatabase, run, all
} from '../helpers/warBattleTestHarness.js';

const { insertUprising } = await import('../../src/repositories/simulationUprisingRepository.js');
const { insertCity } = await import('../../src/repositories/simulationCityRepository.js');
const { listWarNegotiations } = await import('../../src/repositories/peace/peaceNegotiationRepository.js');
const { uprisingAccessionBlock } = await import('../../src/repositories/confederation/uprisingConfederationRepository.js');
const { applyUprisingMediationTurn } = await import('../../src/services/peace/uprisingMediationService.js');
const { approveRound } = await import('../../src/services/peace/peaceNegotiationService.js');
const { admitConfederationMemberRecord } = await import('../../src/services/confederation/confederationMembershipAdminService.js');

test.after(removeTemporaryDatabase);

test('povratak republike: posredovanje čeka opstanak, a prijem ustanika čeka mir', async () => {
  const simulationId = await createSimulation('Posredovanje u ustanku');
  await run("UPDATE simulations SET mode = 'single_player' WHERE id = ?;", [simulationId]);
  const rebel = await createState(simulationId, 'Ustanici', 100);
  const target = await createState(simulationId, 'Republika', 300);
  const otherMember = await createState(simulationId, 'Druga republika', 200);
  const federation = await createConfederation(simulationId, 'Konfederacija', [otherMember]);
  const { wars: [war] } = await createWarRecord(simulationId, {
    name: 'Ustanak', sideAParticipantIds: [rebel], sideBParticipantIds: [target]
  });
  const cityId = await insertCity(simulationId, rebel, {
    name: 'Grad ustanka', cell: 1, isCapital: true, population: 1000, infrastructure: 50
  });
  await insertUprising(simulationId, {
    stateId: rebel, targetStateId: target, nationalityId: null, warId: war.id, turnNumber: 0, cityIds: [cityId], cellCount: 1
  });
  await admitConfederationMemberRecord(simulationId, federation, { memberStateId: target });

  await assert.rejects(admitConfederationMemberRecord(simulationId, federation, { memberStateId: rebel }), /tek poslije mira/);
  const initial = await getWarDetailRecord(simulationId, war.id);
  assert.equal(initial.uprisingMediation.elapsedMonths, 0);
  assert.match(initial.uprisingMediation.block, /12 mjeseci/);
  await applyUprisingMediationTurn(simulationId);
  assert.deepEqual(await listWarNegotiations(simulationId, war.id), []);

  await run('UPDATE simulations SET current_year = current_year + 1, turn_number = 4 WHERE id = ?;', [simulationId]);
  await run('UPDATE simulation_cities SET state_id = ? WHERE id = ?;', [target, cityId]);
  await applyUprisingMediationTurn(simulationId);
  assert.deepEqual(await listWarNegotiations(simulationId, war.id), []);
  await run('UPDATE simulation_cities SET state_id = ? WHERE id = ?;', [rebel, cityId]);
  await applyUprisingMediationTurn(simulationId);
  await applyUprisingMediationTurn(simulationId);

  const offers = await listWarNegotiations(simulationId, war.id);
  assert.equal(offers.length, 1);
  const [offer] = offers;
  const [round] = offer.rounds;
  assert.equal(round.senderStateId, federation);
  assert.deepEqual(new Set(round.requiredAiStateIds), new Set([rebel, target]));
  assert.equal(round.body.territorialPrinciple, 'uti_possidetis');
  const parties = await all('SELECT state_id FROM simulation_war_participants WHERE war_id = ?;', [war.id]);
  assert.deepEqual(new Set(parties.map(({ state_id }) => state_id)), new Set([rebel, target]));

  await approveRound(simulationId, offer, round, { stateId: target });
  assert.match(await uprisingAccessionBlock(simulationId, federation, rebel), /tek poslije mira/);
  const [updated] = await listWarNegotiations(simulationId, war.id);
  await approveRound(simulationId, updated, updated.rounds[0], { stateId: rebel });
  const [signed] = await listWarNegotiations(simulationId, war.id);
  assert.equal(signed.status, 'accepted', signed.resultMessage);
  assert.equal(await uprisingAccessionBlock(simulationId, federation, rebel), null);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  all, createConfederation, createSimulation, createState, createWarRecord, removeTemporaryDatabase, run
} from '../helpers/warBattleTestHarness.js';

const { insertUprising } = await import('../../src/repositories/simulationUprisingRepository.js');
const { insertCity } = await import('../../src/repositories/simulationCityRepository.js');
const { listWarNegotiations } = await import('../../src/repositories/peace/peaceNegotiationRepository.js');
const { findConfederationMembership } = await import('../../src/repositories/cabinet/cabinetLookupRepository.js');
const { applyUprisingMediationTurn } = await import('../../src/services/peace/uprisingMediationService.js');
const { rejectRound } = await import('../../src/services/peace/peaceNegotiationService.js');
const { applyPeaceNegotiationTurn } = await import('../../src/services/peace/peaceNegotiationAi.js');
const { admitConfederationMemberRecord } = await import('../../src/services/confederation/confederationMembershipAdminService.js');

test.after(removeTemporaryDatabase);

// Ustanak protiv clanice konfederacije sa jednim gradom ustanika (Issue #158).
async function setupUprising(name) {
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
  return { simulationId, rebel, target, federation, war };
}

async function advance(simulationId, turnNumber) {
  await run('UPDATE simulations SET current_year = start_year + ?, current_month = 1, turn_number = ? WHERE id = ?;',
    [Math.floor(turnNumber / 4), turnNumber, simulationId]);
}

async function recordTerritory(simulationId, stateId, territories) {
  for (const [turnNumber, territory] of territories) {
    await run(`INSERT INTO simulation_state_turn_stats (simulation_id, state_id, turn_number, year, month, territory)
      VALUES (?, ?, ?, 1990, 1, ?) ON CONFLICT (simulation_id, state_id, turn_number) DO UPDATE SET territory = excluded.territory;`,
    [simulationId, stateId, turnNumber, territory]);
  }
}

test('REQ-SW-795: konfederacija ponavlja posredovanje 4 poteza poslije odbijene ponude', async () => {
  const { simulationId, war } = await setupUprising('Ponovljeno posredovanje');
  await advance(simulationId, 4);
  await applyUprisingMediationTurn(simulationId);
  const [first] = await listWarNegotiations(simulationId, war.id);
  assert.equal(first.rounds[0].body.uprisingSettlement, undefined);
  await rejectRound(simulationId, first, first.rounds[0], 'Republika odbija.');
  for (const turn of [5, 7]) {
    await advance(simulationId, turn);
    await applyUprisingMediationTurn(simulationId);
    assert.equal((await listWarNegotiations(simulationId, war.id)).length, 1, `potez ${turn}`);
  }
  await advance(simulationId, 8);
  await applyUprisingMediationTurn(simulationId);
  const offers = await listWarNegotiations(simulationId, war.id);
  assert.equal(offers.length, 2);
  assert.equal(offers[0].openedTurn, 8);
});

test('REQ-SW-796: predug rat se rjesava mirom i prijemom ustanika u konfederaciju', async () => {
  const { simulationId, rebel, target, federation, war } = await setupUprising('Rjesenje ustanka');
  await advance(simulationId, 12);
  await recordTerritory(simulationId, rebel, [[8, 5], [9, 5], [10, 6], [11, 6], [12, 6]]);
  await applyUprisingMediationTurn(simulationId);
  const [offer] = await listWarNegotiations(simulationId, war.id);
  assert.deepEqual(offer.rounds[0].body.uprisingSettlement, { confederationId: federation, rebelStateId: rebel, targetStateId: target });
  assert.match(offer.rounds[0].body.name, /Rješenje rata/);

  await applyPeaceNegotiationTurn(simulationId);
  const [signed] = await listWarNegotiations(simulationId, war.id);
  assert.equal(signed.status, 'accepted', signed.resultMessage);
  assert.match(signed.resultMessage, /primljeni u konfederaciju/);
  assert.equal((await findConfederationMembership(simulationId, rebel))?.confederationId, federation);
  const [row] = await all('SELECT status FROM simulation_wars WHERE id = ?;', [war.id]);
  assert.notEqual(row.status, 'active');
});

test('REQ-SW-796: ustanici koji gube rat ne dobijaju rjesenje, samo obican mirovni predlog', async () => {
  const { simulationId, rebel, war } = await setupUprising('Ustanak gubi');
  await advance(simulationId, 12);
  await recordTerritory(simulationId, rebel, [[8, 9], [9, 8], [10, 7], [11, 6], [12, 5]]);
  await applyUprisingMediationTurn(simulationId);
  const [offer] = await listWarNegotiations(simulationId, war.id);
  assert.equal(offer.rounds[0].body.uprisingSettlement, undefined);
  assert.equal(await findConfederationMembership(simulationId, rebel), null);
});

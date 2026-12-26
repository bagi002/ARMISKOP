import assert from 'node:assert/strict';
import test from 'node:test';
import { createCellAccess, federalizeCaptureChanges } from '../../../shared/movement/index.js';
import {
  addWarParticipantRecords, createConfederation, createSimulation, createState, createWarRecord, getWarDetailRecord,
  removeTemporaryDatabase
} from '../helpers/warBattleTestHarness.js';

const { insertUprising } = await import('../../src/repositories/simulationUprisingRepository.js');
const { loadMovementRelations } = await import('../../src/repositories/movement/movementRelationsRepository.js');
const { admitConfederationMemberRecord } = await import('../../src/services/confederation/confederationMembershipAdminService.js');

// Issue #149: ustanak protiv republike koja se zatim vratila u konfederaciju; konfederacija je van tog rata.
async function setup() {
  const id = await createSimulation(`Ustanak-${Date.now()}-${Math.random()}`);
  const rebel = await createState(id, 'RSK', 100);
  const croatia = await createState(id, 'Hrvatska', 300);
  const serbia = await createState(id, 'Srbija', 300);
  const sfrj = await createConfederation(id, 'SFRJ', [serbia]);
  const { wars: [war] } = await createWarRecord(id, {
    name: 'Ustanak', sideAParticipantIds: [rebel], sideBParticipantIds: [croatia]
  });
  await insertUprising(id, {
    stateId: rebel, targetStateId: croatia, nationalityId: null, warId: war.id, turnNumber: 0, cityIds: [], cellCount: 1
  });
  await admitConfederationMemberRecord(id, sfrj, { memberStateId: croatia });
  return { id, rebel, croatia, serbia, sfrj, warId: war.id };
}

test('konfederacija van ustanka prolazi kroz teritoriju ustanika, ali je ne osvaja', async () => {
  const game = await setup();
  const { relations, confederationOf } = await loadMovementRelations(game.id);
  assert.deepEqual(relations.enemies[String(game.sfrj)] ?? [], []);
  assert.ok(relations.enemies[String(game.croatia)].includes(game.rebel));

  const holders = new Map([[1, game.rebel], [2, game.croatia]]);
  assert.equal(createCellAccess(holders, relations, game.sfrj)(1), true);
  assert.equal(createCellAccess(holders, relations, game.serbia)(1), false, 'prolaz ima samo vojska konfederacije');
  assert.equal(createCellAccess(holders, relations, game.rebel)(2), true);

  const [change] = federalizeCaptureChanges([{ cell: 1, from: game.rebel, to: game.croatia }], { confederationOf, relations });
  assert.equal(change.to, game.croatia, 'plijen ostaje republici koja ratuje');
});

test('kada konfederacija udje u rat, ustanici su joj neprijatelji i plijen je federalni', async () => {
  const game = await setup();
  const { war } = await getWarDetailRecord(game.id, game.warId);
  await addWarParticipantRecords(game.id, game.warId, { side: 'B', participantIds: [game.sfrj], expectedVersion: war.version });
  const { relations, confederationOf } = await loadMovementRelations(game.id);
  assert.ok(relations.enemies[String(game.sfrj)].includes(game.rebel));
  const [change] = federalizeCaptureChanges([{ cell: 1, from: game.rebel, to: game.croatia }], { confederationOf, relations });
  assert.equal(change.to, game.sfrj);
});

test.after(removeTemporaryDatabase);

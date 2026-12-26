import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { findSimulationMap, saveMapOwnership } from '../../src/repositories/simulationMapRepository.js';
import {
  DIRECTION_FROM_MEMBER,
  DIRECTION_TO_MEMBER,
  transferConfederationTerritory
} from '../../src/repositories/confederation/confederationTerritoryTransferRepository.js';

async function makeFederation(simulationId, name, memberIds) {
  const insert = await run(
    'INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation) VALUES (?, ?, 0, 0, 1);',
    [simulationId, name]
  );
  const federationId = Number(insert.lastID);
  for (const memberId of memberIds) {
    await run(
      `INSERT INTO simulation_confederation_members
       (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 10);`,
      [simulationId, federationId, memberId]
    );
  }
  return federationId;
}

test('predaja federalne i oduzimanje republici van mira (REQ-SW-544)', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const federationId = await makeFederation(simulationId, 'Savez', [severId, jugId]);

  const map = await findSimulationMap(simulationId);
  const severLocals = map.holders
    .map((holder, local) => (Number(holder) === severId ? local : -1))
    .filter((local) => local >= 0)
    .slice(0, 4);
  assert.ok(severLocals.length >= 4, 'treba bar 4 ćelije Severa');

  const federalLocal = severLocals[0];
  const federalCell = Number(map.landCells[federalLocal]);
  map.holders[federalLocal] = federationId;
  map.officials[federalLocal] = federationId;
  // Druga celija: federalna okupacija Severa (official ostaje Sever).
  const occupiedLocal = severLocals[2] ?? severLocals[1];
  const occupiedCell = Number(map.landCells[occupiedLocal]);
  map.holders[occupiedLocal] = federationId;
  map.officials[occupiedLocal] = severId;
  await saveMapOwnership(map);

  const given = await transferConfederationTerritory(simulationId, federationId, {
    memberStateId: jugId,
    direction: DIRECTION_TO_MEMBER,
    cellIds: [federalCell],
    recognize: true
  });
  assert.equal(given.cellCount, 1);
  assert.equal(given.toStateId, jugId);

  const afterGive = await findSimulationMap(simulationId);
  assert.equal(Number(afterGive.holders[federalLocal]), jugId);
  assert.equal(Number(afterGive.officials[federalLocal]), jugId);

  const givenOccupied = await transferConfederationTerritory(simulationId, federationId, {
    memberStateId: jugId,
    direction: DIRECTION_TO_MEMBER,
    cellIds: [occupiedCell],
    recognize: true
  });
  assert.equal(givenOccupied.keptOccupiedCells, 1);
  const afterOcc = await findSimulationMap(simulationId);
  assert.equal(Number(afterOcc.holders[occupiedLocal]), jugId);
  assert.equal(Number(afterOcc.officials[occupiedLocal]), severId, 'okupacija ostaje pod novim holderom');

  const takeLocal = severLocals.find((local) => (
    local !== federalLocal && local !== occupiedLocal && Number(afterOcc.holders[local]) === severId
  ));
  assert.ok(takeLocal !== undefined, 'treba preostalu ćeliju Severa');
  const takeCell = Number(afterOcc.landCells[takeLocal]);
  assert.equal(Number(afterOcc.holders[takeLocal]), severId);

  const taken = await transferConfederationTerritory(simulationId, federationId, {
    memberStateId: severId,
    direction: DIRECTION_FROM_MEMBER,
    cellIds: [takeCell],
    recognize: true
  });
  assert.equal(taken.cellCount, 1);
  assert.equal(taken.toStateId, federationId);

  const afterTake = await findSimulationMap(simulationId);
  assert.equal(Number(afterTake.holders[takeLocal]), federationId);
  assert.equal(Number(afterTake.officials[takeLocal]), federationId);

  const stillSeverLocal = severLocals.find((local) => Number(afterTake.holders[local]) === severId);
  assert.ok(stillSeverLocal !== undefined, 'treba ćelija koja još drži Sjever');
  const stillSeverCell = Number(afterTake.landCells[stillSeverLocal]);
  await assert.rejects(
    () => transferConfederationTerritory(simulationId, federationId, {
      memberStateId: jugId,
      direction: DIRECTION_TO_MEMBER,
      cellIds: [stillSeverCell]
    }),
    /samo ćelije koje direktno drži konfederacija/
  );
});

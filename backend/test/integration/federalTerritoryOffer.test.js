import assert from 'node:assert/strict';
import test from 'node:test';
import { acceptsFederalOffer, resolveFederalHandover } from '../../../shared/confederation/index.js';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { applyFederalHandover } from '../../src/repositories/confederation/federalHandoverRepository.js';
import { executeFederalTerritoryOffer } from '../../src/repositories/confederation/federalTerritoryOfferRepository.js';
import { findSimulationMap, saveMapOwnership } from '../../src/repositories/simulationMapRepository.js';
import { insertSimulationWar } from '../../src/repositories/simulationWarRepository.js';

// REQ-SW-807 (Issue #187): osvojeno u ratu koji traje ne predaje se; poslije mira clanica prihvata ponudu.
test('dok traje rat nema predaje ni po narodu; AI prihvata samo grad sa svojim narodom', () => {
  const members = [{ stateId: 1, nationalityId: 11 }];
  const region = { officialStateId: 9, composition: new Map([[11, 900]]), borders: new Map() };
  assert.equal(resolveFederalHandover({ ...region, ownerAtWar: true }, members), null);
  const target = resolveFederalHandover({ ...region, ownerAtWar: false }, members);
  assert.equal(target.reason, 'majority_nation');
  assert.equal(acceptsFederalOffer(target, members[0], region.composition), true);
  const foreign = new Map([[19, 900]]);
  assert.equal(acceptsFederalOffer({ stateId: 1, reason: 'largest_share' }, members[0], foreign), false);
});

test('igrac-clanica dobija ponudu tek poslije rata; odbijena oblast joj se ne nudi ponovo', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const federationId = Number((await run(
    'INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation) VALUES (?, ?, 0, 0, 1);',
    [simulationId, 'Savez']
  )).lastID);
  await run(`INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent)
     VALUES (?, ?, ?, 10);`, [simulationId, federationId, jugId]);
  const playerId = Number((await run('INSERT INTO simulation_players (simulation_id, name) VALUES (?, ?);', [simulationId, 'Ana'])).lastID);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [playerId, jugId]);
  const map = await findSimulationMap(simulationId);
  const conquered = map.holders.findIndex((holder) => Number(holder) === severId);
  map.holders[conquered] = federationId;
  await saveMapOwnership(map);
  await run('UPDATE simulation_states SET territories = ? WHERE id = ?;', [map.cellKm2, federationId]);
  const warId = await insertSimulationWar(simulationId, {
    name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [federationId], sideBParticipantIds: [severId]
  });
  const offers = () => all("SELECT * FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = 'federal_territory_offer';", [simulationId]);

  assert.deepEqual(await applyFederalHandover(simulationId, { turnNumber: 5 }), [], 'rat traje: nema predaje ni ponude');
  await run("UPDATE simulation_wars SET status = 'completed' WHERE id = ?;", [warId]);
  await applyFederalHandover(simulationId, { turnNumber: 6 });
  await applyFederalHandover(simulationId, { turnNumber: 6 });
  const [offer] = await offers();
  assert.equal((await offers()).length, 1, 'otvorena ponuda se ne ponavlja');
  assert.equal(Number(offer.state_id), jugId);
  assert.equal(Number((await findSimulationMap(simulationId)).holders[conquered]), federationId, 'bez prihvatanja nema predaje');

  await run("UPDATE simulation_pending_decisions SET status = 'rejected' WHERE id = ?;", [offer.id]);
  await applyFederalHandover(simulationId, { turnNumber: 7 });
  assert.equal((await offers()).length, 1, 'odbijena oblast se istoj clanici ne nudi ponovo');

  const decision = { stateId: jugId, payload: JSON.parse(offer.payload_json) };
  await executeFederalTerritoryOffer(simulationId, decision);
  const after = await findSimulationMap(simulationId);
  assert.deepEqual([Number(after.holders[conquered]), Number(after.officials[conquered])], [jugId, severId]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveFederalHandover } from '../../../shared/confederation/index.js';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { applyFederalHandover } from '../../src/repositories/confederation/federalHandoverRepository.js';
import { findSimulationMap, saveMapOwnership } from '../../src/repositories/simulationMapRepository.js';

// REQ-SW-772 (Issue #147): konfederacija sto krace drzi teritoriju.
const members = [{ stateId: 1, nationalityId: 11 }, { stateId: 2, nationalityId: 12 }, { stateId: 3, nationalityId: 12 }];
const region = (extra) => ({ officialStateId: 9, ownerAtWar: true, composition: new Map(), borders: new Map(), ...extra });

test('teritorija clanice vraca se njoj, a tudja ide clanici cija nacija je najbrojnija', () => {
  assert.equal(resolveFederalHandover(region({ officialStateId: 2, composition: new Map([[11, 900]]) }), members).stateId, 2);
  assert.equal(resolveFederalHandover(region({ ownerAtWar: false, composition: new Map([[11, 500], [19, 400]]) }), members).stateId, 1);
  const byBorder = region({ ownerAtWar: false, composition: new Map([[12, 500]]), borders: new Map([[3, 4], [2, 1]]) });
  assert.equal(resolveFederalHandover(byBorder, members).stateId, 3);
});

test('tudja nacija ostaje federalna samo dok traje rat sa vlasnikom', () => {
  const foreign = { composition: new Map([[19, 900], [11, 20], [12, 80]]), borders: new Map([[2, 5]]) };
  assert.equal(resolveFederalHandover(region(foreign), members), null);
  assert.equal(resolveFederalHandover(region({ ...foreign, ownerAtWar: false }), members).stateId, 2);
  assert.equal(resolveFederalHandover(region({ ownerAtWar: false }), []), null);
});

test('predaja u partiji mijenja drzaoca i km2, a zvanicna granica ostaje', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const federationId = Number((await run(
    'INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation) VALUES (?, ?, 0, 0, 1);',
    [simulationId, 'Savez']
  )).lastID);
  await run(
    `INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent)
     VALUES (?, ?, ?, 10);`, [simulationId, federationId, jugId]
  );
  const map = await findSimulationMap(simulationId);
  const jugLocals = map.holders.flatMap((holder, local) => (Number(holder) === jugId ? [local] : [])).slice(0, 2);
  const severLocal = map.holders.findIndex((holder) => Number(holder) === severId);
  const [returned, federal] = jugLocals;
  [returned, federal, severLocal].forEach((local) => { map.holders[local] = federationId; });
  map.officials[federal] = federationId;
  await saveMapOwnership(map);
  await run('UPDATE simulation_states SET territories = ? WHERE id = ?;', [3 * map.cellKm2, federationId]);

  const handovers = await applyFederalHandover(simulationId);
  assert.equal(handovers.reduce((sum, entry) => sum + entry.cellCount, 0), 1);
  const after = await findSimulationMap(simulationId);
  assert.equal(Number(after.holders[returned]), jugId);
  assert.equal(Number(after.holders[federal]), federationId, 'zvanicno federalna celija je odluka GM-a');
  // REQ-SW-807: AI clanica odbija ponudu grada bez svog naroda, pa celija ostaje federalna.
  assert.deepEqual([Number(after.holders[severLocal]), Number(after.officials[severLocal])], [federationId, severId]);
  const [state] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [federationId]);
  assert.equal(Number(state.territories), 2 * map.cellKm2);
  assert.deepEqual(await applyFederalHandover(simulationId), []);
});

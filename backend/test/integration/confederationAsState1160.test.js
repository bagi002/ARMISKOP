import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createWorld, run, setRelationValue } from '../helpers/unificationTestHarness.js';

// Druge države konfederaciju vide kao državu (REQ-SW-1520, Issue #1160). K je konfederacija, a M njena članica
// koja na karti graniči sa A, B i C.
const { findMandateOption } = await import('../../../shared/government/index.js');
const { executeUltimatum, validateUltimatumDemand } = await import('../../src/repositories/diplomacy/ultimatumExecutionRepository.js');
const { loadStateRelations } = await import('../../src/repositories/diplomacy/diplomacyReadRepository.js');
const { loadLatestArmyPoints } = await import('../../src/repositories/premier/premierWarRepository.js');
const { recordTurnSnapshot } = await import('../../src/repositories/simulationStatisticsRepository.js');
const { loadUnMemberMetricsForState } = await import('../../src/repositories/simulationUnMemberMetricsRepository.js');
const { getStateThreatsRecord } = await import('../../src/services/diplomacy/threatService.js');
const { TREATY_HANDLER } = await import('../../src/services/foreign/foreignTreatyHandler.js');
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { loadPremierWorld } = await import('../../src/services/premier/premierWorldService.js');
const { computeTargetTensions } = await import('../../src/services/premier/warTensionService.js');

const sorted = (values) => [...values].sort((left, right) => left - right);

async function addUnit(simulationId, stateId, personnel) {
  await createSimulationArmyRecord(simulationId, { name: `Vojska ${stateId}`, stateId });
  const [army] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  await createSimulationArmyGroupRecord(simulationId, Number(army.id), { parentGroupId: null, type: 'unit', name: '', nameIsAuto: true, unitType: 'infantry', personnel });
  await run(
    `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity, purchase_year, purchase_month)
     SELECT ?, army_id, MAX(id), 'Puška', 'small_arms', 60, 60, 10, 1, ?, 1990, 1 FROM simulation_army_groups WHERE army_id = ?;`,
    [simulationId, personnel, army.id]
  );
}

const neighborsOf = async (simulationId, stateId) => sorted((await loadPremierWorld(simulationId, stateId)).neighborsOf(stateId));

test('susjedi vlade su konfederacija i strane sile, a poslije izlaska opet bivša članica', async () => {
  const { simulationId, id } = await createWorld();
  assert.ok((await neighborsOf(simulationId, id.A)).includes(id.K));
  assert.ok(!(await neighborsOf(simulationId, id.A)).includes(id.M));
  assert.deepEqual(await neighborsOf(simulationId, id.K), sorted([id.A, id.B, id.C]));
  assert.ok((await loadStateRelations(simulationId, id.A)).ultimatumOptions.neighborStateIds.includes(id.K));
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ?;', [simulationId]);
  assert.ok((await neighborsOf(simulationId, id.A)).includes(id.M));
  assert.deepEqual(await neighborsOf(simulationId, id.K), []);
});

test('snaga konfederacije je isti broj u statistici, na ekranu prijetnji i u UN, a svaka vojska je ubrojana jednom', async () => {
  const { simulationId, id } = await createWorld();
  await addUnit(simulationId, id.K, 300);
  await addUnit(simulationId, id.M, 200);
  await recordTurnSnapshot(simulationId);
  const points = await loadLatestArmyPoints(simulationId);
  assert.ok(points.get(id.M) > 0 && points.get(id.K) > points.get(id.M));
  const near = (value) => assert.ok(Math.abs(value - points.get(id.K)) <= 1, `${value} ≠ ${points.get(id.K)}`);
  near((await getStateThreatsRecord(simulationId, id.A)).threats.find((entry) => entry.stateId === id.K).points);
  near((await getStateThreatsRecord(simulationId, id.M)).ownPoints);
  near((await loadUnMemberMetricsForState(simulationId, id.K)).armyPoints);
  assert.ok((await loadUnMemberMetricsForState(simulationId, id.M)).armyPoints < points.get(id.K));
});

test('rat i sporazum idu konfederaciji; članici samo kad je odnos sa njom bolji', async () => {
  const { simulationId, id } = await createWorld();
  const targets = async (stateId) => sorted((await computeTargetTensions(await loadPremierWorld(simulationId, stateId), 1, 'balanced')).map((entry) => entry.targetId));
  assert.ok((await targets(id.A)).includes(id.K));
  assert.ok(!(await targets(id.A)).includes(id.M));
  assert.deepEqual(await targets(id.K), sorted([id.A, id.B, id.C]));

  const params = { ...findMandateOption('foreign.treaties').defaultParams(), cancelAlliances: false };
  const proposal = async () => (await TREATY_HANDLER.plan(await loadPremierWorld(simulationId, id.A), params, 1)).actions.find((action) => action.type === 'propose');
  await run('DELETE FROM simulation_relations WHERE simulation_id = ?;', [simulationId]);
  await setRelationValue(simulationId, id.A, id.K, 45, 0);
  await setRelationValue(simulationId, id.A, id.M, 60, 0);
  assert.equal((await proposal()).toStateId, id.K, 'glavni sagovornik je konfederacija');
  await setRelationValue(simulationId, id.A, id.K, 0, 0);
  assert.equal((await proposal()).toStateId, id.M, 'bliska republika sa spoljnom autonomijom ostaje sagovornik');
  await setRelationValue(simulationId, id.A, id.M, -5, 0);
  assert.equal(await proposal(), undefined);
});

test('ultimatum konfederaciji: ćelije i grad daje članica koja ih drži', async () => {
  const { simulationId, id } = await createWorld();
  const territory = async () => Number((await all('SELECT territories FROM simulation_states WHERE id = ?;', [id.M]))[0].territories);
  const offer = (terms) => ({ fromStateId: id.A, toStateId: id.K, terms });
  const before = await territory();
  await executeUltimatum(simulationId, offer({ demand: 'cells', cellCount: 2 }), 1);
  assert.ok(await territory() < before);
  const [city] = await all('SELECT id, state_id FROM simulation_cities WHERE simulation_id = ? AND state_id = ? AND is_capital = 0;', [simulationId, id.M]);
  await validateUltimatumDemand(simulationId, offer({ demand: 'city', cityId: Number(city.id) }));
  await executeUltimatum(simulationId, offer({ demand: 'city', cityId: Number(city.id) }), 1);
  assert.equal(Number((await all('SELECT state_id FROM simulation_cities WHERE id = ?;', [city.id]))[0].state_id), id.A);
});

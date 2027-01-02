import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { getSimulationCityRecord } = await import('../../src/services/simulationEconomyService.js');
const cityActions = await import('../../src/services/simulationCityActionService.js');
const engineerReads = await import('../../src/services/education/engineerReadService.js');
const { insertEngineer, listSimulationEngineers } = await import('../../src/repositories/simulationEngineerRepository.js');
const { ensureEducationSchema } = await import('../../src/config/schemas/educationSchema.js');
const economy = await import('../../../shared/economy/index.js');
const education = await import('../../../shared/education/index.js');

async function setup(levels) {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(stateId, 100000000);
  const [capital] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [stateId]);
  await cityActions.buildCityFactory(simulationId, capital.id, { name: 'Kombinat' });
  await run('UPDATE simulation_factories SET xp = ? WHERE city_id = ?;', [economy.resolveFactoryLevelThreshold(4) + 100, capital.id]);
  const [factory] = await all('SELECT id FROM simulation_factories WHERE city_id = ?;', [capital.id]);
  const ids = [];
  for (const [index, level] of levels.entries()) {
    const id = await insertEngineer(simulationId, {
      firstName: 'Test', lastName: String(index), skill: 'productivity', level,
      xp: education.resolveEngineerLevelThreshold(level), homeStateId: stateId, workStateId: stateId, universityId: null,
      universityName: '', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: null
    });
    await run('UPDATE simulation_engineers SET factory_id = ?, joined_factory_turn = 0 WHERE id = ?;', [factory.id, id]);
    ids.push(id);
  }
  return { simulationId, capital, ids };
}

test('REQ-SW-1656: potez bira perkove, čuva ih i obračunava majstora pogona', async () => {
  const { simulationId, capital, ids } = await setup([9, 5, 3]);
  await executeSimulationNextTurn(simulationId);
  const [first, second, third] = await listSimulationEngineers(simulationId);
  assert.deepEqual(first.workPerks.map((entry) => entry.key).sort(), ['foreman', 'plantMaster']);
  assert.deepEqual(first.workPerks.map((entry) => entry.level), [5, 8]);
  assert.equal(second.workPerks.length, 1);
  assert.equal(third.workPerks.length, 0);
  assert.ok(first.career.some((entry) => entry.type === 'perk' && entry.text.startsWith('Izabran perk')));

  const before = await getSimulationCityRecord(simulationId, capital.id);
  const [shown] = before.city.factories;
  const expected = education.resolveFactoryEngineerEffects(await listSimulationEngineers(simulationId));
  assert.equal(shown.engineerEffects.levelSums.productivity, expected.levelSums.productivity);
  assert.ok(expected.levelSums.productivity > 17);

  // Procjena sljedećeg poteza i obračun daju isti iznos.
  await executeSimulationNextTurn(simulationId);
  const [city] = await all('SELECT last_factory_income AS income FROM simulation_cities WHERE id = ?;', [capital.id]);
  assert.ok(Math.abs(Number(city.income) - before.city.projectedFactoryIncome) < 1);

  const record = await engineerReads.getSimulationEngineerRecord(simulationId, ids[0]);
  assert.equal(record.engineer.perkDossier.entries.length, 3);
  assert.ok(record.engineer.perkDossier.entries.every((entry) => entry.active));
  assert.ok(record.engineer.contribution > 0);
});

test('REQ-SW-1653: kolege poslovođe stiču 20 % više iskustva', async () => {
  const { simulationId, ids } = await setup([4, 3]);
  await run('UPDATE simulation_engineers SET work_perks = ? WHERE id = ?;', [JSON.stringify([{ key: 'foreman', level: 5, turn: 0 }]), ids[0]]);
  const before = await listSimulationEngineers(simulationId);
  await executeSimulationNextTurn(simulationId);
  const after = await listSimulationEngineers(simulationId);
  const gain = education.resolveEngineerXpGain(4);
  assert.ok(Math.abs(after[0].xp - before[0].xp - gain) < 1e-9);
  assert.ok(Math.abs(after[1].xp - before[1].xp - gain * 1.2) < 1e-9);
});

test('REQ-SW-1657: stari inženjeri biraju kroz 8 poteza, dopuna šeme je ponovljiva', async () => {
  const { simulationId } = await setup(Array.from({ length: 16 }, () => 6));
  await run('ALTER TABLE simulation_engineers DROP COLUMN perk_ready_turn;');
  await ensureEducationSchema(run, all);
  const ready = (await listSimulationEngineers(simulationId)).map((engineer) => engineer.perkReadyTurn);
  await ensureEducationSchema(run, all);
  const again = await listSimulationEngineers(simulationId);
  assert.deepEqual(again.map((engineer) => engineer.perkReadyTurn), ready);
  const [{ turn_number: turn }] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  assert.equal(new Set(ready).size, 8);
  assert.ok(ready.every((value) => value > turn && value <= turn + 8));
  await executeSimulationNextTurn(simulationId);
  const first = (await listSimulationEngineers(simulationId)).filter((engineer) => engineer.workPerks.length > 0);
  assert.equal(first.length, 2);
  for (let index = 1; index < 8; index += 1) await executeSimulationNextTurn(simulationId);
  assert.ok((await listSimulationEngineers(simulationId)).every((engineer) => engineer.workPerks.length > 0));
});

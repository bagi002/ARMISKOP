import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-convert-kf-')), 't.sqlite');

const { initializeDatabase, all, run } = await import('../../src/config/database.js');
const { convertStateToConfederationRecord } = await import(
  '../../src/services/confederation/convertToConfederationService.js'
);
const { createMapForExistingSimulation } = await import('../../src/repositories/simulationMapLegacyRepository.js');
const { findSimulationMap } = await import('../../src/repositories/simulationMapRepository.js');
const { insertCatalog, setTitularNationality } = await import(
  '../../src/repositories/nationality/nationalityCatalogRepository.js'
);

await initializeDatabase();

async function seedStateWithMap() {
  await run(
    `INSERT INTO simulations (name, start_year, current_year, current_month, mode)
     VALUES ('Convert KF', 1997, 1997, 1, 'single_player');`
  );
  const [{ id: simulationId }] = await all('SELECT id FROM simulations ORDER BY id DESC LIMIT 1;');
  await insertCatalog(simulationId, [
    { id: 'serbs', name: 'Srbi', color: '#4a6fa5' },
    { id: 'croats', name: 'Hrvati', color: '#c45c26' }
  ]);
  const nations = await all('SELECT id, name FROM simulation_nationalities WHERE simulation_id = ?;', [simulationId]);
  const serbId = nations.find((row) => row.name === 'Srbi').id;
  const croatId = nations.find((row) => row.name === 'Hrvati').id;

  await run(
    `INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation, color)
     VALUES (?, 'Jugoslavija', 1000, 40000, 0, '#6b8f71');`,
    [simulationId]
  );
  const [{ id: stateId }] = await all('SELECT id FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
  await setTitularNationality(stateId, serbId);

  await createMapForExistingSimulation(simulationId, {
    seed: 'convert-test',
    anchors: {},
    colors: { [String(stateId)]: '#6b8f71' }
  });
  const map = await findSimulationMap(simulationId);
  assert.ok(map);
  assert.ok(map.landCells.length >= 2);

  const half = Math.floor(map.landCells.length / 2);
  assert.ok(half >= 1 && map.landCells.length - half >= 1);
  return {
    simulationId,
    stateId,
    serbId,
    croatId,
    cellA: map.landCells.slice(0, half).map(Number),
    cellB: map.landCells.slice(half).map(Number),
    totalCells: map.landCells.length
  };
}

test('convert-to-confederation dijeli celije i postavlja titularne', async () => {
  const { simulationId, stateId, serbId, croatId, cellA, cellB } = await seedStateWithMap();
  await convertStateToConfederationRecord(simulationId, stateId, {
    name: 'KF Jugoslavija',
    members: [
      { name: 'Srbija', nationalityId: serbId, contributionPercent: 40, cellIds: cellA },
      { name: 'Hrvatska', nationalityId: croatId, contributionPercent: 30, cellIds: cellB }
    ]
  });

  const [kf] = await all('SELECT name, is_confederation, territories FROM simulation_states WHERE id = ?;', [stateId]);
  assert.equal(Number(kf.is_confederation), 1);
  assert.equal(Number(kf.territories), 0);
  assert.equal(kf.name, 'KF Jugoslavija');

  const members = await all(
    `SELECT s.name, s.territories, s.nationality_id, m.contribution_percent
     FROM simulation_confederation_members m
     INNER JOIN simulation_states s ON s.id = m.member_state_id
     WHERE m.confederation_state_id = ?
     ORDER BY s.name;`,
    [stateId]
  );
  assert.equal(members.length, 2);
  assert.equal(members[0].name, 'Hrvatska');
  assert.equal(Number(members[0].nationality_id), croatId);
  assert.equal(members[1].name, 'Srbija');
  assert.equal(Number(members[1].nationality_id), serbId);

  const map = await findSimulationMap(simulationId);
  assert.ok(!map.holders.includes(Number(stateId)));
});

test('convert odbija nepotpunu podjelu', async () => {
  const { simulationId, stateId, serbId, cellA } = await seedStateWithMap();
  await assert.rejects(
    () => convertStateToConfederationRecord(simulationId, stateId, {
      members: [{ name: 'Samo pola', nationalityId: serbId, contributionPercent: 10, cellIds: cellA.slice(0, 1) }]
    }),
    /pokriti sve celije|Podjela mora pokriti/
  );
});

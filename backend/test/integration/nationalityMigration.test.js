import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// Prelaz starih partija (REQ-SW-641): samo dodaje i pravi kopiju baze.
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-nat-migration-'));
process.env.ARMISKOP_DB_PATH = path.join(directory, 'm.sqlite');
const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { MIGRATION_ID, migrateNationalityModel } = await import('../../src/config/schemas/nationalityModelMigration.js');
await initializeDatabase();

test('stari sastav, statistika i inzenjeri dobijaju katalog bez gubitka i bez diranja starih redova', async () => {
  await run('DELETE FROM armiskop_data_migrations WHERE id = ?;', [MIGRATION_ID]);
  await run('CREATE TABLE simulation_city_nationalities (simulation_id INTEGER, city_id INTEGER, nationality_state_id INTEGER, population INTEGER);');
  await run('CREATE TABLE simulation_state_nationality_turn_stats (simulation_id INTEGER, state_id INTEGER, turn_number INTEGER, nationality_state_id INTEGER, population INTEGER);');
  const game = (await run("INSERT INTO simulations (name, start_year, current_year, current_month) VALUES ('Stara', 1960, 1960, 1);")).lastID;
  const state = async (name) => (await run(
    'INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, color) VALUES (?, ?, 1, 100, ?);',
    [game, name, '#123456']
  )).lastID;
  const owner = await state('Vlasnik');
  const other = await state('Druga');
  const city = (await run(
    "INSERT INTO simulation_cities (simulation_id, state_id, name, map_cell, population) VALUES (?, ?, 'Grad', 7, 1030);",
    [game, owner]
  )).lastID;
  const deleted = 999999;
  for (const [nationality, population] of [[owner, 700], [other, 300], [deleted, 30]]) {
    await run('INSERT INTO simulation_city_nationalities VALUES (?, ?, ?, ?);', [game, city, nationality, population]);
  }
  await run('INSERT INTO simulation_state_nationality_turn_stats VALUES (?, ?, 0, ?, 700);', [game, owner, owner]);
  await run(
    `INSERT INTO simulation_engineers (simulation_id, first_name, last_name, skill, nationality_state_id, home_state_id, work_state_id, graduated_turn, arrived_state_turn)
     VALUES (?, 'A', 'B', 'productivity', ?, ?, ?, 0, 0);`,
    [game, other, other, owner]
  );
  const legacy = await all('SELECT * FROM simulation_city_nationalities ORDER BY population;');

  const result = await migrateNationalityModel(run, all, process.env.ARMISKOP_DB_PATH);
  assert.equal(result.status, 'applied');
  assert.ok(fs.statSync(result.backupPath).size > 0);
  assert.deepEqual(await all('SELECT * FROM simulation_city_nationalities ORDER BY population;'), legacy);

  const living = await all(
    `SELECT e.name, p.population FROM simulation_city_population_nationalities p
     INNER JOIN simulation_nationalities e ON e.id = p.nationality_id WHERE p.city_id = ? ORDER BY p.population DESC;`,
    [city]
  );
  assert.deepEqual(living, [{ name: 'Vlasnik', population: 700 }, { name: 'Druga', population: 300 }, { name: `Država #${deleted}`, population: 30 }]);
  const titular = new Map((await all('SELECT id, nationality_id FROM simulation_states WHERE simulation_id = ?;', [game])).map((row) => [row.id, row.nationality_id]));
  assert.ok(titular.get(owner) && titular.get(other));
  assert.deepEqual(await all('SELECT nationality_id, percent FROM simulation_city_birth_shares WHERE city_id = ?;', [city]),
    [{ nationality_id: titular.get(owner), percent: 100 }]);
  assert.equal((await all('SELECT nationality_id FROM simulation_engineers WHERE simulation_id = ?;', [game]))[0].nationality_id, titular.get(other));
  assert.equal((await all('SELECT nationality_id FROM simulation_population_nationality_stats WHERE simulation_id = ?;', [game]))[0].nationality_id, titular.get(owner));
  assert.equal((await migrateNationalityModel(run, all, process.env.ARMISKOP_DB_PATH)).status, 'already_applied');
});

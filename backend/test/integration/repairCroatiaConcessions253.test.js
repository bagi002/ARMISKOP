import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Samo privremena baza; skripta se nikad ne poziva nad zivom bazom.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-croatia-')), 't.sqlite');

const { initializeDatabase, all, run } = await import('../../src/config/database.js');
const { planRepair, applyRepair } = await import('../../scripts/repairCroatiaConcessions253.js');
await initializeDatabase();

async function seed({ contribution = 32, armyAllowed = 1, armyLimit = 5000, demandIds = [479, 487], notes = ['x, opstanak KF', 'y, opstanak KF'] } = {}) {
  await run('DELETE FROM simulations;');
  await run("INSERT INTO simulations (id, name, start_year, current_year, current_month, mode) VALUES (253, 'T', 1967, 1970, 1, 'single_player');");
  await run("INSERT INTO simulation_states (id, simulation_id, name, starting_budget, territories, is_confederation) VALUES (1155, 253, 'SFRJ', 0, 0, 1), (1157, 253, 'Hrvatska', 0, 0, 0);");
  await run(
    `INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent, army_allowed, army_limit)
     VALUES (253, 1155, 1157, ?, ?, ?);`,
    [contribution, armyAllowed, armyLimit]
  );
  for (const [index, id] of demandIds.entries()) {
    await run(
      `INSERT INTO simulation_pending_decisions (id, simulation_id, state_id, post, option_key, kind, payload_json, created_turn, expires_turn, status, resolved_turn, result_note)
       VALUES (?, 253, 1155, 'p', 'o', 'confederation_rights_demand', '{"memberId":1157}', 1, 9, 'confirmed', 40, ?);`,
      [id, notes[index]]
    );
  }
}

const member = async () => (await all('SELECT contribution_percent, army_allowed, army_limit FROM simulation_confederation_members;'))[0];

test('ispravno stanje: popravka vraca 95% / bez vojske i biljezi zahtjeve', async () => {
  await seed();
  await applyRepair();
  assert.deepEqual(await member(), { contribution_percent: 95, army_allowed: 0, army_limit: null });
  assert.equal((await planRepair()).skip, 'Popravka je vec primijenjena.');
});

for (const [name, options] of [
  ['GM je promijenio limit vojske', { armyLimit: 2000 }],
  ['GM je promijenio doprinos', { contribution: 40 }],
  ['vojska vise nije dozvoljena', { armyAllowed: 0 }],
  ['nedostaje zahtjev #487', { demandIds: [479], notes: ['x, opstanak KF'] }],
  ['drugi zahtjev umjesto #487', { demandIds: [479, 488] }],
  ['zahtjev nije "radi opstanka KF"', { notes: ['x, opstanak KF', 'y, redovni zahtjev'] }]
]) {
  test(`prekida bez upisa: ${name}`, async () => {
    await seed(options);
    const before = await member();
    const notes = await all('SELECT id, result_note FROM simulation_pending_decisions ORDER BY id;');
    await assert.rejects(applyRepair());
    assert.deepEqual(await member(), before);
    assert.deepEqual(await all('SELECT id, result_note FROM simulation_pending_decisions ORDER BY id;'), notes);
  });
}

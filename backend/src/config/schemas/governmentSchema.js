import { createRandom } from '../../../../shared/map/prng.js';
import { resolveInitialPerkXp, rollEngineerPerk } from '../../../../shared/government/index.js';
import { applyGovernmentLeaderName } from '../../repositories/government/governmentLeaderNameRepository.js';

// Vlada drzave (REQ-SW-308): perk inzenjera i funkcije u vladi (premijer + 7 ministarstava).
async function ensureEngineerPerkColumns(run, all) {
  const columns = await all('PRAGMA table_info(simulation_engineers);');
  if (!columns.some((column) => column.name === 'perk_key')) {
    await run('ALTER TABLE simulation_engineers ADD COLUMN perk_key TEXT;');
  }
  if (!columns.some((column) => column.name === 'perk_xp')) {
    await run('ALTER TABLE simulation_engineers ADD COLUMN perk_xp REAL NOT NULL DEFAULT 0;');
  }
}

// Jednokratno: postojeci inzenjeri bez perka dobijaju deterministicki perk (po id-u, sa sklonoscu vestine)
// na nivou 1 + floor(nivo / 4).
async function assignMissingEngineerPerks(run, all) {
  const rows = await all('SELECT id, skill, level FROM simulation_engineers WHERE perk_key IS NULL;');
  for (const row of rows) {
    const perkKey = rollEngineerPerk(row.skill, createRandom(`engineer-perk:${row.id}`));
    await run('UPDATE simulation_engineers SET perk_key = ?, perk_xp = ? WHERE id = ?;', [
      perkKey,
      resolveInitialPerkXp(row.level),
      row.id
    ]);
  }
}

async function ensureGovernmentSchema(run, all) {
  const stateColumns = await all('PRAGMA table_info(simulation_states);');
  if (!stateColumns.some(({ name }) => name === 'last_cabinet_reshuffle_turn')) {
    await run('ALTER TABLE simulation_states ADD COLUMN last_cabinet_reshuffle_turn INTEGER;');
  }
  await ensureEngineerPerkColumns(run, all);
  await assignMissingEngineerPerks(run, all);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_government_posts (
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      post TEXT NOT NULL,
      engineer_id INTEGER NOT NULL UNIQUE,
      appointed_turn INTEGER NOT NULL,
      PRIMARY KEY (state_id, post),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (engineer_id) REFERENCES simulation_engineers(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_government_posts_sim ON simulation_government_posts(simulation_id);');
  await applyGovernmentLeaderName(run);
}

export { ensureGovernmentSchema };

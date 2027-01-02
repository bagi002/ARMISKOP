import { traitsByOrdinal } from '../../../../shared/education/engineerTraits.js';

// Struka, sklonost, radno mjesto i razlog posla (REQ-SW-1590, REQ-SW-1597). Ponovljivo pokretanje.
const ENGINEER_COLUMNS = Object.freeze({
  profession: 'TEXT', preference: 'TEXT', workplace_type: 'TEXT', workplace_id: 'INTEGER', job_note: 'TEXT'
});

async function addColumns(run, all, table, columns) {
  const existing = new Set((await all(`PRAGMA table_info(${table});`)).map((column) => column.name));
  for (const [name, type] of Object.entries(columns)) {
    if (!existing.has(name)) await run(`ALTER TABLE ${table} ADD COLUMN ${name} ${type};`);
  }
}

// Postojeći inženjeri: ravnomjerno po rednom broju u partiji, pa ista partija uvijek dobije isto. Posao se ne dira.
async function backfillTraits(run, all) {
  const pending = await all('SELECT DISTINCT simulation_id FROM simulation_engineers WHERE profession IS NULL OR preference IS NULL;');
  for (const { simulation_id: simulationId } of pending) {
    const rows = await all('SELECT id, profession, preference FROM simulation_engineers WHERE simulation_id = ? ORDER BY id;', [simulationId]);
    for (const [ordinal, row] of rows.entries()) {
      if (row.profession && row.preference) continue;
      const traits = traitsByOrdinal(ordinal);
      await run('UPDATE simulation_engineers SET profession = COALESCE(profession, ?), preference = COALESCE(preference, ?) WHERE id = ?;',
        [traits.profession, traits.preference, row.id]);
    }
  }
}

async function ensureEngineerTraitsSchema(run, all) {
  await addColumns(run, all, 'simulation_engineers', ENGINEER_COLUMNS);
  // NULL = ravnomjerno po strukama (REQ-SW-1591).
  await addColumns(run, all, 'simulation_universities', { profession_weights: 'TEXT' });
  await backfillTraits(run, all);
}

export { ensureEngineerTraitsSchema };

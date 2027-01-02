// Perkovi koje inženjer sam bira (REQ-SW-1656, 1657).
const PHASE_IN_TURNS = 8;

// Ponovljiva dopuna: postojeći inženjeri sa bar 5 nivoa biraju postepeno, kroz sljedećih 8 poteza.
// Potez zavisi samo od ID-a inženjera i trenutnog poteza partije, pa je za istu partiju uvijek isti.
async function ensureEngineerWorkPerks(run, all) {
  const columns = new Set((await all('PRAGMA table_info(simulation_engineers);')).map((column) => column.name));
  if (!columns.has('work_perks')) {
    await run("ALTER TABLE simulation_engineers ADD COLUMN work_perks TEXT NOT NULL DEFAULT '[]';");
  }
  if (!columns.has('perk_ready_turn')) {
    await run('ALTER TABLE simulation_engineers ADD COLUMN perk_ready_turn INTEGER;');
    await run(
      `UPDATE simulation_engineers
       SET perk_ready_turn = 1 + (id % ${PHASE_IN_TURNS})
         + COALESCE((SELECT s.turn_number FROM simulations s WHERE s.id = simulation_engineers.simulation_id), 0)
       WHERE level >= 5;`
    );
  }
}

export { PHASE_IN_TURNS, ensureEngineerWorkPerks };

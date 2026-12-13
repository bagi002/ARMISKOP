// Raspored promjene boje drzave na mapi (REQ-SW-743): iz scenarija, uz boju i clanstvo sa starta.
// Stvarna boja ostaje u simulation_states.color (cuva se u snimku partije); stare partije nemaju redove.
// applied_color je zadnja boja koju je upisao raspored: razlicita trenutna boja znaci da ju je igrac rucno promijenio.
// color_manual = 1 kada je igrac boju izmijenio kroz izmjenu drzave (i kada ju je vratio na boju rasporeda); stari redovi 0.
async function ensureStateColorScheduleSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_color_schedules (
      state_id INTEGER PRIMARY KEY,
      simulation_id INTEGER NOT NULL,
      base_color TEXT,
      applied_color TEXT,
      color_manual INTEGER NOT NULL DEFAULT 0,
      start_confederation_id INTEGER,
      schedule_json TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
}

export { ensureStateColorScheduleSchema };

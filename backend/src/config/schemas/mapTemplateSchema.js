// Moje mape iz editora (REQ-SW-585): sablon MapTemplate v1 kao JSON; ugradjene mape ostaju fajlovi u presets/maps.
async function ensureMapTemplateSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS map_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      payload_json TEXT NOT NULL,
      generator_version TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

export { ensureMapTemplateSchema };

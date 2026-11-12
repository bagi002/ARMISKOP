// Glavni grad konfederacije (REQ-SW-459): jedan grad clanice, odvojen od glavnih gradova republika.
async function ensureConfederationCapitalSchema(run, all) {
  const columns = await all('PRAGMA table_info(simulation_states);');
  if (!columns.some((column) => column.name === 'confederation_capital_city_id')) {
    await run('ALTER TABLE simulation_states ADD COLUMN confederation_capital_city_id INTEGER;');
  }
}

export { ensureConfederationCapitalSchema };

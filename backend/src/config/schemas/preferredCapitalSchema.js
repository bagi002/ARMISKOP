async function ensurePreferredCapitalSchema(run, all) {
  const columns = await all('PRAGMA table_info(simulation_states);');
  if (!columns.some((column) => column.name === 'preferred_capital_city_id')) {
    await run('ALTER TABLE simulation_states ADD COLUMN preferred_capital_city_id INTEGER;');
  }
}

export { ensurePreferredCapitalSchema };

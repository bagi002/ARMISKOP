// Kolone proizvoda dodate poslije prve verzije seme: povlacenje, uloga i godina modela, pocetak rasprodaje, tehnologija izrade.
const ADDED_PRODUCT_COLUMNS = {
  withdrawn_turn: 'INTEGER', role: 'TEXT', model_year: 'INTEGER', clearance_turn: 'INTEGER', process_level: 'INTEGER NOT NULL DEFAULT 0'
};

// Dopune tabela kompanija za baze nastale prije novih kolona.
async function addCompanyColumns(run, all) {
  // Starije baze nemaju prekidac ucenja agenata; dodaje se kolona (stare kolone ostaju neiskoriscene).
  const policyColumns = await all('PRAGMA table_info(simulation_market_policy);');
  if (!policyColumns.some((column) => column.name === 'learning_enabled')) {
    await run('ALTER TABLE simulation_market_policy ADD COLUMN learning_enabled INTEGER NOT NULL DEFAULT 1;');
  }
  const productColumns = await all('PRAGMA table_info(simulation_company_products);');
  for (const [name, type] of Object.entries(ADDED_PRODUCT_COLUMNS)) {
    if (productColumns.some((column) => column.name === name)) continue;
    await run(`ALTER TABLE simulation_company_products ADD COLUMN ${name} ${type};`);
  }
  // Proizvodi povuceni pre evidencije dobijaju oznaku -9999 ("pre evidencije"); obracun poteza uvek upisuje stvarni potez.
  await run(`UPDATE simulation_company_products SET withdrawn_turn = -9999
    WHERE withdrawn_turn IS NULL AND (phase = 'archived' OR sales_status IN ('withdrawn', 'unavailable'));`);
}

export { addCompanyColumns };

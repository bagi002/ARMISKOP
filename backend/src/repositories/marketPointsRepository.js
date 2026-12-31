import { all } from '../config/database.js';
import { isProductWithdrawn } from '../companies/productionPlanPolicy.js';
import { averageMarketPoints } from '../../../shared/weapons/weaponObsolescence.js';

// Prosjek poena po komadu za ponude koje su sada na tržištu, po kategoriji (REQ-SW-1511).
async function loadMarketPoints(simulationId) {
  const rows = await all(
    'SELECT category, attack, defense, health, phase, sales_status AS salesStatus FROM simulation_company_products WHERE simulation_id = ?;',
    [simulationId]
  );
  return averageMarketPoints(rows.filter((row) => !isProductWithdrawn(row)));
}

export { loadMarketPoints };

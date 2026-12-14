import { all } from '../../config/database.js';

// Ukupno naruceno naoruzanje po tipu (REQ-SW-800): neisporucene serije potpisanih ugovora
// koji nisu zavrseni ni otkazani. Bez stateId vazi za cijelo trziste.
const OPEN_ORDER_SQL = `
  SELECT p.category AS category, SUM(b.quantity) AS quantity, SUM(b.quantity * b.unit_price) AS value,
         COUNT(DISTINCT c.id) AS contracts
    FROM simulation_procurement_batches b
    INNER JOIN simulation_procurement_contracts c ON c.id = b.contract_id
    INNER JOIN simulation_company_products p ON p.id = c.product_id
   WHERE c.simulation_id = ? AND b.status NOT IN ('delivered', 'cancelled')
     AND c.status NOT IN ('completed', 'cancelled')`;

function emptyOrdered() {
  return { quantity: 0, value: 0, contracts: 0 };
}

// { kategorija: { quantity, value, contracts } }
async function loadOrderedWeaponsByCategory(simulationId, stateId = null) {
  const rows = await all(
    `${OPEN_ORDER_SQL}${stateId ? ' AND c.state_id = ?' : ''} GROUP BY p.category;`,
    stateId ? [simulationId, stateId] : [simulationId]
  );
  return Object.fromEntries(rows.map((row) => [row.category, {
    quantity: Number(row.quantity) || 0,
    value: Number(row.value) || 0,
    contracts: Number(row.contracts) || 0
  }]));
}

export { emptyOrdered, loadOrderedWeaponsByCategory };

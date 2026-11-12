import { all } from '../../config/database.js';

// Ugovori i tenderi vojske za general.buy (REQ-SW-448, REQ-SW-449).
// Aktivni ugovori ciji neisporucene serije kasne: [{ contractId, name, category, lateTurns, quantity }].
async function loadLateContracts(armyId) {
  const rows = await all(
    `SELECT c.id, p.name, p.category, MAX(b.late_turns) AS late_turns, SUM(b.quantity) AS quantity
     FROM simulation_procurement_contracts c
     INNER JOIN simulation_procurement_batches b ON b.contract_id = c.id AND b.status = 'pending'
     INNER JOIN simulation_company_products p ON p.id = c.product_id
     WHERE c.army_id = ? AND c.status = 'active'
     GROUP BY c.id HAVING MAX(b.late_turns) > 0 ORDER BY c.id ASC;`,
    [armyId]
  );
  return rows.map((row) => ({
    contractId: Number(row.id), name: row.name, category: row.category, lateTurns: Number(row.late_turns) || 0, quantity: Number(row.quantity) || 0
  }));
}

// Drzava moze imati samo jedan otvoren tender po kategoriji, bez obzira na vojsku.
async function loadOpenTenderCategories(armyId) {
  const rows = await all(
    `SELECT DISTINCT category FROM simulation_procurement_tenders
     WHERE status = 'open' AND state_id = (SELECT state_id FROM simulation_armies WHERE id = ?);`,
    [armyId]
  );
  return rows.map((row) => row.category);
}

export { loadLateContracts, loadOpenTenderCategories };

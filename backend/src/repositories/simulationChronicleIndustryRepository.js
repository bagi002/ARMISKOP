import { all } from '../config/database.js';

// Stanje industrije za snimak hronike i ugovori o nabavci potpisani posle prethodnog izdanja (REQ-SW-275).
async function loadChronicleIndustry(simulationId) {
  const companies = await all('SELECT id, name, status, credit_drawn FROM simulation_companies WHERE simulation_id = ?;', [simulationId]);
  const products = await all(
    `SELECT id, company_id, name, category FROM simulation_company_products
     WHERE simulation_id = ? AND phase != 'archived' AND sales_status NOT IN ('withdrawn', 'unavailable');`,
    [simulationId]
  );
  const [contract] = await all('SELECT MAX(id) AS max_id FROM simulation_procurement_contracts WHERE simulation_id = ?;', [simulationId]);
  return {
    companies: Object.fromEntries(companies.map((row) => [row.id, { name: row.name, status: row.status, creditDrawn: Math.round(Number(row.credit_drawn) || 0) }])),
    products: Object.fromEntries(products.map((row) => [row.id, { name: row.name, category: row.category, companyId: Number(row.company_id) }])),
    maxContractId: Number(contract?.max_id ?? 0),
    lines: await loadLineCapacity(simulationId),
    market: await loadLatestMarket(simulationId),
    maxDeliveryId: await findMaxDeliveryId(simulationId)
  };
}

// Kapacitet aktivnih proizvodnih linija: { companyId: { kategorija: kapacitet } } (REQ-SW-282).
async function loadLineCapacity(simulationId) {
  const rows = await all(
    `SELECT company_id, category, SUM(capacity_points) AS capacity FROM simulation_company_lines
     WHERE simulation_id = ? AND state = 'active' GROUP BY company_id, category;`,
    [simulationId]
  );
  const lines = {};
  rows.forEach((row) => {
    lines[row.company_id] = { ...(lines[row.company_id] ?? {}), [row.category]: Math.round(Number(row.capacity) || 0) };
  });
  return lines;
}

async function loadLatestMarket(simulationId) {
  const rows = await all(
    `SELECT category, avg_price, company_count, stock_units, capacity_units, backlog_units FROM simulation_market_turn_stats m
     WHERE simulation_id = ? AND turn_number = (SELECT MAX(turn_number) FROM simulation_market_turn_stats WHERE simulation_id = m.simulation_id);`,
    [simulationId]
  );
  return Object.fromEntries(rows.map((row) => [row.category, {
    avgPrice: row.avg_price === null ? null : Math.round(Number(row.avg_price)),
    companyCount: Number(row.company_count) || 0,
    stock: Number(row.stock_units) || 0,
    capacity: Math.round(Number(row.capacity_units) || 0),
    backlog: Number(row.backlog_units) || 0
  }]));
}

async function findMaxDeliveryId(simulationId) {
  const [row] = await all(
    `SELECT MAX(d.id) AS max_id FROM simulation_procurement_deliveries d
     INNER JOIN simulation_procurement_contracts c ON c.id = d.contract_id WHERE c.simulation_id = ?;`,
    [simulationId]
  );
  return Number(row?.max_id ?? 0);
}

// Najveca isporuka posle prethodnog izdanja (po vrednosti).
async function findLargestDeliveryAfter(simulationId, deliveryId) {
  const [row] = await all(
    `SELECT d.id, d.quantity, d.value, c.state_id, c.company_id, s.name AS state_name, co.name AS company_name,
            p.name AS product_name, p.category
     FROM simulation_procurement_deliveries d
     INNER JOIN simulation_procurement_contracts c ON c.id = d.contract_id
     LEFT JOIN simulation_states s ON s.id = c.state_id
     LEFT JOIN simulation_companies co ON co.id = c.company_id
     LEFT JOIN simulation_company_products p ON p.id = c.product_id
     WHERE c.simulation_id = ? AND d.id > ?
     ORDER BY d.value DESC, d.id ASC LIMIT 1;`,
    [simulationId, deliveryId]
  );
  if (!row) return null;
  return {
    id: Number(row.id),
    quantity: Number(row.quantity),
    value: Number(row.value),
    state: { id: Number(row.state_id), name: row.state_name ?? '' },
    company: { id: Number(row.company_id), name: row.company_name ?? '' },
    product: row.product_name ?? '',
    category: row.category ?? null
  };
}

// Ugovor upisan naknadno sa ranijim potezom potpisa (vec objavljen) se ne objavljuje ponovo.
async function listChronicleContractsAfter(simulationId, contractId, fromSignedTurn = 0) {
  const rows = await all(
    `SELECT c.id, c.state_id, c.company_id, c.quantity, c.total_value,
            s.name AS state_name, co.name AS company_name, p.name AS product_name
     FROM simulation_procurement_contracts c
     LEFT JOIN simulation_states s ON s.id = c.state_id
     LEFT JOIN simulation_companies co ON co.id = c.company_id
     LEFT JOIN simulation_company_products p ON p.id = c.product_id
     WHERE c.simulation_id = ? AND c.id > ? AND c.signed_turn >= ?
     ORDER BY c.total_value DESC, c.id ASC;`,
    [simulationId, contractId, fromSignedTurn]
  );
  return rows.map((row) => ({
    id: Number(row.id),
    state: { id: Number(row.state_id), name: row.state_name ?? '' },
    company: { id: Number(row.company_id), name: row.company_name ?? '' },
    product: row.product_name ?? '',
    quantity: Number(row.quantity),
    value: Number(row.total_value)
  }));
}

export { findLargestDeliveryAfter, listChronicleContractsAfter, loadChronicleIndustry };

import { all, run } from '../config/database.js';
import { resolveBaseValue } from '../companies/productDesignPolicy.js';
import { applyCondition, resolveArmyStackCondition } from '../models/weaponAgingPolicy.js';

// Fizicke serije zalihe (REQ-SW-160): FIFO po datumu proizvodnje, stanje po profilu starenja.
function normalizeLotRow(row) {
  return {
    id: Number(row.id), companyId: Number(row.company_id), productId: Number(row.product_id),
    quantityFree: Number(row.quantity_free), quantityReserved: Number(row.quantity_reserved), unitCost: Number(row.unit_cost),
    producedYear: Number(row.produced_year), producedMonth: Number(row.produced_month), producedTurn: Number(row.produced_turn), source: row.source
  };
}

async function listLots(simulationId, { companyId = null, productId = null } = {}) {
  const conditions = ['simulation_id = ?', '(quantity_free > 0 OR quantity_reserved > 0)'];
  const params = [simulationId];
  if (companyId) { conditions.push('company_id = ?'); params.push(companyId); }
  if (productId) { conditions.push('product_id = ?'); params.push(productId); }
  const rows = await all(`SELECT * FROM simulation_company_inventory WHERE ${conditions.join(' AND ')} ORDER BY produced_turn ASC, id ASC;`, params);
  return rows.map(normalizeLotRow);
}

async function insertLot({ simulationId, companyId, productId, quantity, reserved = 0, unitCost, date, turn, source = 'production' }) {
  const result = await run(
    `INSERT INTO simulation_company_inventory (simulation_id, company_id, product_id, quantity_free, quantity_reserved, unit_cost,
       produced_year, produced_month, produced_turn, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, companyId, productId, quantity, reserved, unitCost, date.year, date.month, turn, source]
  );
  return Number(result.lastID);
}

// Tekuce statistike serije: bazne statistike proizvoda puta stanje od datuma proizvodnje.
function resolveLotStats(product, lot, date) {
  const condition = resolveArmyStackCondition({ purchase_year: lot.producedYear, purchase_month: lot.producedMonth, refit_months: 0 }, date);
  return { ...applyCondition({ attack: product.attack, defense: product.defense, health: product.health }, condition), condition };
}

function resolveLotBaseValue(product, lot, date) {
  return resolveBaseValue({ category: product.category, ...resolveLotStats(product, lot, date) });
}

// Prosecna osnovica prvih `quantity` slobodnih komada (FIFO) - cena robe sa stanja.
function resolveFifoBaseValue(product, lots, date, quantity) {
  let remaining = Number(quantity);
  let total = 0;
  let counted = 0;
  for (const lot of lots) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, lot.quantityFree);
    if (take <= 0) continue;
    total += take * resolveLotBaseValue(product, lot, date);
    counted += take;
    remaining -= take;
  }
  return counted > 0 ? total / counted : resolveBaseValue(product);
}

// Rezervacija slobodnih komada FIFO; vraca raspodelu po serijama.
async function reserveFreeUnits(simulationId, productId, quantity) {
  const lots = (await listLots(simulationId, { productId })).filter((lot) => lot.quantityFree > 0);
  const available = lots.reduce((sum, lot) => sum + lot.quantityFree, 0);
  if (available < quantity) {
    throw new Error('Kompanija više nema dovoljno slobodne robe na stanju.');
  }
  const allocations = [];
  let remaining = Number(quantity);
  for (const lot of lots) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, lot.quantityFree);
    await run(
      'UPDATE simulation_company_inventory SET quantity_free = quantity_free - ?, quantity_reserved = quantity_reserved + ? WHERE id = ? AND quantity_free >= ?;',
      [take, take, lot.id, take]
    );
    allocations.push({ inventoryId: lot.id, quantity: take, lot });
    remaining -= take;
  }
  return allocations;
}

// Slobodni komadi modela napustaju skladiste; rezervisani ostaju kupcima.
async function clearFreeStock(productId) {
  await run('UPDATE simulation_company_inventory SET quantity_free = 0 WHERE product_id = ?;', [productId]);
}

async function releaseReservations(allocations) {
  for (const allocation of allocations) {
    await run(
      'UPDATE simulation_company_inventory SET quantity_free = quantity_free + ?, quantity_reserved = quantity_reserved - ? WHERE id = ?;',
      [allocation.quantity, allocation.quantity, allocation.inventoryId]
    );
  }
}

async function consumeReservations(allocations) {
  for (const allocation of allocations) {
    await run('UPDATE simulation_company_inventory SET quantity_reserved = quantity_reserved - ? WHERE id = ?;', [allocation.quantity, allocation.inventoryId]);
  }
}

// GM korekcija slobodne zalihe: pozitivno dodaje seriju, negativno skida FIFO (bez prihoda).
async function adjustFreeStock({ simulationId, companyId, productId, delta, unitCost, date, turn }) {
  if (delta > 0) {
    return insertLot({ simulationId, companyId, productId, quantity: delta, unitCost, date, turn, source: 'gm' });
  }
  let remaining = -delta;
  for (const lot of (await listLots(simulationId, { productId })).filter((entry) => entry.quantityFree > 0)) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, lot.quantityFree);
    await run('UPDATE simulation_company_inventory SET quantity_free = quantity_free - ? WHERE id = ?;', [take, lot.id]);
    remaining -= take;
  }
  if (remaining > 0) throw new Error('Ne može se skinuti više robe nego što je slobodno na stanju.');
  return null;
}

async function findLotsByIds(ids) {
  if (ids.length === 0) return [];
  const rows = await all(`SELECT * FROM simulation_company_inventory WHERE id IN (${ids.map(() => '?').join(',')});`, ids);
  return rows.map(normalizeLotRow);
}

async function listReservations(batchId) {
  const rows = await all('SELECT inventory_id, quantity FROM simulation_procurement_reservations WHERE batch_id = ?;', [batchId]);
  return rows.map((row) => ({ inventoryId: Number(row.inventory_id), quantity: Number(row.quantity) }));
}

async function saveReservations(batchId, allocations) {
  for (const allocation of allocations) {
    await run('INSERT INTO simulation_procurement_reservations (batch_id, inventory_id, quantity) VALUES (?, ?, ?);', [batchId, allocation.inventoryId, allocation.quantity]);
  }
}

async function clearReservations(batchId) {
  await run('DELETE FROM simulation_procurement_reservations WHERE batch_id = ?;', [batchId]);
}

export {
  clearFreeStock,
  adjustFreeStock,
  findLotsByIds,
  clearReservations,
  consumeReservations,
  insertLot,
  listLots,
  listReservations,
  releaseReservations,
  reserveFreeUnits,
  resolveFifoBaseValue,
  resolveLotBaseValue,
  resolveLotStats,
  saveReservations
};

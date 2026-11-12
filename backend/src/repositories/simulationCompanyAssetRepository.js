import { all, run } from '../config/database.js';

// Linije, proizvodni nalozi i razvojni projekti kompanija (REQ-SW-158, REQ-SW-167).
function normalizeLineRow(row) {
  return {
    id: Number(row.id), companyId: Number(row.company_id), category: row.category, capacityPoints: Number(row.capacity_points),
    state: row.state, investmentValue: Number(row.investment_value), readyTurn: row.ready_turn === null ? null : Number(row.ready_turn),
    currentProductId: row.current_product_id === null ? null : Number(row.current_product_id),
    idleTurns: Number(row.idle_turns), createdTurn: Number(row.created_turn)
  };
}

async function listLines(simulationId, companyId = null) {
  const rows = companyId
    ? await all('SELECT * FROM simulation_company_lines WHERE simulation_id = ? AND company_id = ? ORDER BY id;', [simulationId, companyId])
    : await all('SELECT * FROM simulation_company_lines WHERE simulation_id = ? ORDER BY id;', [simulationId]);
  return rows.map(normalizeLineRow);
}

async function insertLine({ simulationId, companyId, category, capacityPoints, state = 'active', investmentValue, readyTurn = null, createdTurn }) {
  const result = await run(
    `INSERT INTO simulation_company_lines (simulation_id, company_id, category, capacity_points, state, investment_value, ready_turn, created_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, companyId, category, capacityPoints, state, investmentValue, readyTurn, createdTurn]
  );
  return Number(result.lastID);
}

async function updateLine(lineId, { state, idleTurns, currentProductId, readyTurn }) {
  await run(
    `UPDATE simulation_company_lines SET state = COALESCE(?, state), idle_turns = COALESCE(?, idle_turns),
       current_product_id = COALESCE(?, current_product_id), ready_turn = COALESCE(?, ready_turn) WHERE id = ?;`,
    [state ?? null, idleTurns ?? null, currentProductId ?? null, readyTurn ?? null, lineId]
  );
}

function normalizeOrderRow(row) {
  return {
    id: Number(row.id), companyId: Number(row.company_id), productId: Number(row.product_id),
    contractBatchId: row.contract_batch_id === null ? null : Number(row.contract_batch_id),
    quantity: Number(row.quantity), completed: Number(row.completed), remaining: Number(row.quantity) - Number(row.completed),
    carriedWork: Number(row.carried_work), unitCost: Number(row.unit_cost), dueTurn: row.due_turn === null ? null : Number(row.due_turn),
    status: row.status, createdTurn: Number(row.created_turn)
  };
}

async function listOpenOrders(simulationId, companyId = null) {
  const rows = companyId
    ? await all("SELECT * FROM simulation_company_orders WHERE simulation_id = ? AND company_id = ? AND status = 'open' ORDER BY id;", [simulationId, companyId])
    : await all("SELECT * FROM simulation_company_orders WHERE simulation_id = ? AND status = 'open' ORDER BY id;", [simulationId]);
  return rows.map(normalizeOrderRow);
}

async function insertOrder({ simulationId, companyId, productId, contractBatchId = null, quantity, unitCost, dueTurn = null, createdTurn }) {
  const result = await run(
    `INSERT INTO simulation_company_orders (simulation_id, company_id, product_id, contract_batch_id, quantity, unit_cost, due_turn, created_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, companyId, productId, contractBatchId, quantity, unitCost, dueTurn, createdTurn]
  );
  return Number(result.lastID);
}

async function updateOrderProgress(orderId, { completed, carriedWork, status }) {
  await run('UPDATE simulation_company_orders SET completed = ?, carried_work = ?, status = ? WHERE id = ?;', [completed, carriedWork, status, orderId]);
}

// Otkaz ugovora: nedovrsen rad ostaje na istom modelu i nastavlja za zalihu.
async function detachContractOrders(batchIds) {
  if (batchIds.length === 0) return;
  await run(
    `UPDATE simulation_company_orders SET contract_batch_id = NULL, due_turn = NULL
     WHERE status = 'open' AND contract_batch_id IN (${batchIds.map(() => '?').join(',')});`,
    batchIds
  );
}

const UNSTARTED_STOCK = "product_id = ? AND status = 'open' AND contract_batch_id IS NULL AND completed = 0 AND carried_work = 0";

async function cancelStockOrders(productId) {
  await run(`UPDATE simulation_company_orders SET status = 'cancelled' WHERE ${UNSTARTED_STOCK};`, [productId]);
}

// Jedan pokretni nezapoceti nalog za zalihu po proizvodu sa tekucim troskom (REQ-SW-187).
async function replanStockOrder({ simulationId, companyId, productId, quantity, unitCost, turn }) {
  if (quantity <= 0) {
    await cancelStockOrders(productId);
    return;
  }
  const rows = await all(`SELECT id FROM simulation_company_orders WHERE ${UNSTARTED_STOCK} ORDER BY id;`, [productId]);
  if (rows.length === 0) {
    await insertOrder({ simulationId, companyId, productId, quantity, unitCost, createdTurn: turn });
    return;
  }
  await run('UPDATE simulation_company_orders SET quantity = ?, unit_cost = ? WHERE id = ?;', [quantity, unitCost, rows[0].id]);
  const surplus = rows.slice(1).map((row) => row.id);
  if (surplus.length > 0) {
    await run(`UPDATE simulation_company_orders SET status = 'cancelled' WHERE id IN (${surplus.map(() => '?').join(',')});`, surplus);
  }
}

// Zapoceti nalozi za zalihu se skracuju na potrebnu kolicinu; komad u izradi se zavrsava (REQ-SW-223).
async function trimStartedStockOrders(productId, keepUnits) {
  const rows = await all(
    `SELECT id, quantity, completed, carried_work FROM simulation_company_orders
     WHERE product_id = ? AND status = 'open' AND contract_batch_id IS NULL AND (completed > 0 OR carried_work > 0) ORDER BY id;`,
    [productId]
  );
  let allowed = Math.max(0, Math.floor(Number(keepUnits) || 0));
  for (const row of rows) {
    const remaining = Number(row.quantity) - Number(row.completed);
    const kept = Math.max(Number(row.carried_work) > 0 ? 1 : 0, Math.min(remaining, allowed));
    allowed = Math.max(0, allowed - kept);
    if (kept === remaining) continue;
    await run('UPDATE simulation_company_orders SET quantity = ?, status = ? WHERE id = ?;',
      [Number(row.completed) + kept, kept > 0 ? 'open' : 'done', row.id]);
  }
}

// Linija se prodaje tacno jednom; vraca false ako je vec prodata (REQ-SW-223).
async function markLineSold(lineId) {
  const result = await run("UPDATE simulation_company_lines SET state = 'sold' WHERE id = ? AND state != 'sold';", [lineId]);
  return Number(result.changes) === 1;
}

function normalizeProjectRow(row) {
  let details = {};
  try {
    details = JSON.parse(row.details_json || '{}');
  } catch (_error) {
    details = {};
  }
  return {
    id: Number(row.id), companyId: Number(row.company_id), projectType: row.project_type, category: row.category,
    baseProductId: row.base_product_id === null ? null : Number(row.base_product_id), linePoints: Number(row.line_points),
    cost: Number(row.cost), startTurn: Number(row.start_turn), readyTurn: Number(row.ready_turn), status: row.status,
    resultProductId: row.result_product_id === null ? null : Number(row.result_product_id), details
  };
}

async function listProjects(simulationId, companyId = null) {
  const rows = companyId
    ? await all('SELECT * FROM simulation_company_projects WHERE simulation_id = ? AND company_id = ? ORDER BY id DESC;', [simulationId, companyId])
    : await all('SELECT * FROM simulation_company_projects WHERE simulation_id = ? ORDER BY id DESC;', [simulationId]);
  return rows.map(normalizeProjectRow);
}

async function insertProject({ simulationId, companyId, projectType, category, baseProductId = null, linePoints = 0, cost, startTurn, readyTurn, details }) {
  const result = await run(
    `INSERT INTO simulation_company_projects (simulation_id, company_id, project_type, category, base_product_id, line_points, cost,
       start_turn, ready_turn, details_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, companyId, projectType, category, baseProductId, linePoints, cost, startTurn, readyTurn, JSON.stringify(details ?? {})]
  );
  return Number(result.lastID);
}

async function updateProject(projectId, { status, resultProductId = null, readyTurn = null }) {
  await run(
    'UPDATE simulation_company_projects SET status = ?, result_product_id = COALESCE(?, result_product_id), ready_turn = COALESCE(?, ready_turn) WHERE id = ?;',
    [status, resultProductId, readyTurn, projectId]
  );
}

export {
  cancelStockOrders,
  detachContractOrders,
  insertLine,
  insertOrder,
  insertProject,
  listLines,
  listOpenOrders,
  listProjects,
  markLineSold,
  replanStockOrder,
  trimStartedStockOrders,
  updateLine,
  updateOrderProgress,
  updateProject
};

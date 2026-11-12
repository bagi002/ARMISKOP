import { all, run } from '../config/database.js';

// Pregovori i proaktivne ponude (REQ-SW-161, REQ-SW-162, REQ-SW-168).
function parseJson(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (_error) {
    return fallback;
  }
}

function normalizeNegotiationRow(row) {
  return {
    id: Number(row.id), simulationId: Number(row.simulation_id), companyId: Number(row.company_id), companyName: row.company_name ?? null,
    productId: Number(row.product_id), productName: row.product_name ?? null, category: row.category ?? null,
    stateId: Number(row.state_id), stateName: row.state_name ?? null,
    armyId: row.army_id === null ? null : Number(row.army_id), groupId: row.group_id === null ? null : Number(row.group_id),
    holdingDistribution: parseJson(row.holding_distribution, null), quantity: Number(row.quantity),
    desired: parseJson(row.desired_json, {}), status: row.status, round: Number(row.round), offerVersion: Number(row.offer_version),
    discount: Number(row.discount), variants: parseJson(row.variants_json, []), message: row.director_message, source: row.source,
    origin: row.origin, rejectionCode: row.rejection_code, requestKey: row.request_key, createdTurn: Number(row.created_turn),
    expiresTurn: Number(row.expires_turn), contractId: row.contract_id === null ? null : Number(row.contract_id), updatedAt: row.updated_at,
    lastCounter: parseJson(row.counter_json, null)
  };
}

const NEGOTIATION_SELECT = `SELECT n.*, c.name AS company_name, p.name AS product_name, p.category AS category, st.name AS state_name
  FROM simulation_procurement_negotiations n
  INNER JOIN simulation_companies c ON c.id = n.company_id
  INNER JOIN simulation_company_products p ON p.id = n.product_id
  INNER JOIN simulation_states st ON st.id = n.state_id`;

async function findNegotiation(simulationId, negotiationId) {
  const [row] = await all(`${NEGOTIATION_SELECT} WHERE n.simulation_id = ? AND n.id = ?;`, [simulationId, negotiationId]);
  return row ? normalizeNegotiationRow(row) : null;
}

async function listNegotiations(simulationId, { stateId = null, companyId = null, statuses = null, limit = 100 } = {}) {
  const conditions = ['n.simulation_id = ?'];
  const params = [simulationId];
  if (stateId) { conditions.push('n.state_id = ?'); params.push(stateId); }
  if (companyId) { conditions.push('n.company_id = ?'); params.push(companyId); }
  if (statuses) { conditions.push(`n.status IN (${statuses.map(() => '?').join(',')})`); params.push(...statuses); }
  const rows = await all(`${NEGOTIATION_SELECT} WHERE ${conditions.join(' AND ')} ORDER BY n.id DESC LIMIT ?;`, [...params, limit]);
  return rows.map(normalizeNegotiationRow);
}

async function insertNegotiation(negotiation) {
  const result = await run(
    `INSERT INTO simulation_procurement_negotiations (simulation_id, company_id, product_id, state_id, army_id, group_id, holding_distribution,
       quantity, desired_json, status, round, discount, variants_json, director_message, source, origin, rejection_code, request_key,
       created_turn, expires_turn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [negotiation.simulationId, negotiation.companyId, negotiation.productId, negotiation.stateId, negotiation.armyId ?? null,
      negotiation.groupId ?? null, negotiation.holdingDistribution ? JSON.stringify(negotiation.holdingDistribution) : null,
      negotiation.quantity, JSON.stringify(negotiation.desired ?? {}), negotiation.status, negotiation.round ?? 1, negotiation.discount ?? 0,
      JSON.stringify(negotiation.variants ?? []), negotiation.message ?? '', negotiation.source ?? 'rules', negotiation.origin ?? 'gm',
      negotiation.rejectionCode ?? null, negotiation.requestKey ?? null, negotiation.createdTurn, negotiation.expiresTurn]
  );
  return Number(result.lastID);
}

// Nova ponuda u istom pregovoru dobija novu verziju; potpis mora navesti tacnu verziju.
async function updateNegotiationOffer(negotiationId, fields) {
  await run(
    `UPDATE simulation_procurement_negotiations SET status = ?, round = ?, discount = ?, variants_json = ?, director_message = ?, source = ?,
       rejection_code = ?, desired_json = ?, quantity = ?, army_id = ?, group_id = ?, holding_distribution = ?, expires_turn = ?,
       request_key = ?, counter_json = ?, offer_version = offer_version + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?;`,
    [fields.status, fields.round, fields.discount ?? 0, JSON.stringify(fields.variants ?? []), fields.message ?? '', fields.source ?? 'rules',
      fields.rejectionCode ?? null, JSON.stringify(fields.desired ?? {}), fields.quantity, fields.armyId ?? null, fields.groupId ?? null,
      fields.holdingDistribution ? JSON.stringify(fields.holdingDistribution) : null, fields.expiresTurn, fields.requestKey ?? null,
      fields.lastCounter ? JSON.stringify(fields.lastCounter) : null, negotiationId]
  );
}

async function setNegotiationStatus(negotiationId, status, contractId = null) {
  await run(
    'UPDATE simulation_procurement_negotiations SET status = ?, contract_id = COALESCE(?, contract_id), updated_at = CURRENT_TIMESTAMP WHERE id = ?;',
    [status, contractId, negotiationId]
  );
}

async function expireNegotiations(simulationId, turn) {
  const rows = await all(
    "SELECT id FROM simulation_procurement_negotiations WHERE simulation_id = ? AND status = 'offered' AND expires_turn < ?;",
    [simulationId, turn]
  );
  await run(
    "UPDATE simulation_procurement_negotiations SET status = 'expired', updated_at = CURRENT_TIMESTAMP WHERE simulation_id = ? AND status = 'offered' AND expires_turn < ?;",
    [simulationId, turn]
  );
  return rows.map((row) => Number(row.id));
}

// Otvoreni pregovori cija ponuda jos vazi; osnova za rezervaciju robe i kapaciteta (REQ-SW-235).
async function listOpenNegotiationsForHolds(simulationId, turn) {
  const rows = await all(
    `SELECT id, company_id, product_id, state_id, origin, round, variants_json FROM simulation_procurement_negotiations
     WHERE simulation_id = ? AND status = 'offered' AND expires_turn >= ?;`,
    [simulationId, turn]
  );
  return rows.map((row) => ({
    id: Number(row.id), companyId: Number(row.company_id), productId: Number(row.product_id), stateId: Number(row.state_id),
    origin: row.origin, round: Number(row.round), variants: parseJson(row.variants_json, [])
  }));
}

async function countOpenProactiveOffers(companyId) {
  const [row] = await all("SELECT COUNT(*) AS total FROM simulation_procurement_negotiations WHERE company_id = ? AND origin = 'proactive' AND status = 'offered';", [companyId]);
  return Number(row?.total ?? 0);
}

async function listLastProactiveTurns(companyId) {
  const rows = await all("SELECT state_id, MAX(created_turn) AS last_turn FROM simulation_procurement_negotiations WHERE company_id = ? AND origin = 'proactive' GROUP BY state_id;", [companyId]);
  return new Map(rows.map((row) => [Number(row.state_id), Number(row.last_turn)]));
}

export {
  countOpenProactiveOffers,
  expireNegotiations,
  findNegotiation,
  insertNegotiation,
  listLastProactiveTurns,
  listNegotiations,
  listOpenNegotiationsForHolds,
  setNegotiationStatus,
  updateNegotiationOffer
};

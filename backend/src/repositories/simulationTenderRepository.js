import { all, run } from '../config/database.js';
import { resolveCombatPoints } from '../companies/productDesignPolicy.js';

// Tenderi i ponude kompanija (REQ-SW-287..290).
function toNumberOrNull(value) {
  return value === null || value === undefined ? null : Number(value);
}

function parseJson(value) {
  try {
    return value ? JSON.parse(value) : {};
  } catch (_error) {
    return {};
  }
}

// Raspored: kod ugovora vazi raspored ugovora, pre ugovora raspored zapisan na tenderu (REQ-SW-295).
function resolveAllocation(row) {
  const hasContract = row.contract_id !== null && row.contract_id !== undefined;
  const groupId = toNumberOrNull(hasContract ? row.contract_group_id : row.group_id);
  const pending = hasContract ? Boolean(row.contract_allocation_pending) : row.status === 'development' && groupId === null;
  return { groupId, groupName: row.group_name ?? null, allocationPending: pending, holdingDistribution: row.holding_distribution ? parseJson(row.holding_distribution) : null };
}

function normalizeTender(row) {
  return {
    id: Number(row.id), simulationId: Number(row.simulation_id), stateId: Number(row.state_id), stateName: row.state_name ?? null,
    armyId: Number(row.army_id), armyName: row.army_name ?? null, category: row.category, quantity: Number(row.quantity),
    deadlineTurn: toNumberOrNull(row.deadline_turn), minAttack: toNumberOrNull(row.min_attack), minDefense: toNumberOrNull(row.min_defense),
    minHealth: toNumberOrNull(row.min_health), minPoints: toNumberOrNull(row.min_points), status: row.status, createdTurn: Number(row.created_turn), expiresTurn: Number(row.expires_turn),
    awardedBidId: toNumberOrNull(row.awarded_bid_id), contractId: toNumberOrNull(row.contract_id), autoAwarded: Boolean(row.auto_awarded),
    ...resolveAllocation(row)
  };
}

function normalizeBid(row) {
  return {
    id: Number(row.id), tenderId: Number(row.tender_id), companyId: Number(row.company_id), companyName: row.company_name ?? null,
    kind: row.kind, status: row.status, productId: toNumberOrNull(row.product_id), productName: row.product_name ?? null,
    negotiationId: toNumberOrNull(row.negotiation_id), variantId: row.variant_id, projectId: toNumberOrNull(row.project_id),
    projectReadyTurn: toNumberOrNull(row.project_ready_turn),
    quantity: Number(row.quantity), unitPrice: Number(row.unit_price), totalValue: Number(row.total_value),
    advanceAmount: Number(row.advance_amount), advanceShare: Number(row.advance_share),
    firstDeliveryTurn: toNumberOrNull(row.first_delivery_turn), lastDeliveryTurn: toNumberOrNull(row.last_delivery_turn),
    attack: toNumberOrNull(row.attack), defense: toNumberOrNull(row.defense), health: toNumberOrNull(row.health),
    score: toNumberOrNull(row.score), reason: row.reason ?? '', details: parseJson(row.details_json)
  };
}

const TENDER_SELECT = `SELECT t.*, st.name AS state_name, a.name AS army_name, k.group_id AS contract_group_id,
    k.allocation_pending AS contract_allocation_pending, g.name AS group_name
  FROM simulation_procurement_tenders t
  LEFT JOIN simulation_states st ON st.id = t.state_id
  LEFT JOIN simulation_armies a ON a.id = t.army_id
  LEFT JOIN simulation_procurement_contracts k ON k.id = t.contract_id
  LEFT JOIN simulation_army_groups g ON g.id = COALESCE(k.group_id, t.group_id)`;

const BID_SELECT = `SELECT b.*, c.name AS company_name, p.name AS product_name, pr.ready_turn AS project_ready_turn
  FROM simulation_procurement_tender_bids b
  LEFT JOIN simulation_companies c ON c.id = b.company_id
  LEFT JOIN simulation_company_products p ON p.id = b.product_id
  LEFT JOIN simulation_company_projects pr ON pr.id = b.project_id`;

async function insertTender(tender) {
  const result = await run(
    `INSERT INTO simulation_procurement_tenders (simulation_id, state_id, army_id, category, quantity, deadline_turn, min_attack, min_defense,
       min_health, min_points, created_turn, expires_turn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [tender.simulationId, tender.stateId, tender.armyId, tender.category, tender.quantity, tender.deadlineTurn ?? null, tender.minAttack ?? null,
      tender.minDefense ?? null, tender.minHealth ?? null, tender.minPoints ?? null, tender.createdTurn, tender.expiresTurn]
  );
  return Number(result.lastID);
}

async function insertTenderBid(bid) {
  const result = await run(
    `INSERT INTO simulation_procurement_tender_bids (simulation_id, tender_id, company_id, kind, status, product_id, negotiation_id, variant_id,
       quantity, unit_price, total_value, advance_amount, advance_share, first_delivery_turn, last_delivery_turn, attack, defense, health,
       score, reason, details_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [bid.simulationId, bid.tenderId, bid.companyId, bid.kind, bid.status ?? 'offered', bid.productId ?? null, bid.negotiationId ?? null,
      bid.variantId ?? null, bid.quantity ?? 0, bid.unitPrice ?? 0, bid.totalValue ?? 0, bid.advanceAmount ?? 0, bid.advanceShare ?? 0,
      bid.firstDeliveryTurn ?? null, bid.lastDeliveryTurn ?? null, bid.attack ?? null, bid.defense ?? null, bid.health ?? null,
      bid.score ?? null, bid.reason ?? '', JSON.stringify(bid.details ?? {})]
  );
  return Number(result.lastID);
}

async function listTenderBids(tenderIds) {
  if (tenderIds.length === 0) return [];
  const rows = await all(`${BID_SELECT} WHERE b.tender_id IN (${tenderIds.map(() => '?').join(', ')}) ORDER BY b.score DESC, b.id ASC;`, tenderIds);
  return rows.map(normalizeBid);
}

function withPoints(bid, category) {
  if (bid.attack === null) return { ...bid, points: null };
  return { ...bid, points: Number(resolveCombatPoints({ category, attack: bid.attack, defense: bid.defense, health: bid.health }).toFixed(2)) };
}

async function attachBids(tenders) {
  const bids = await listTenderBids(tenders.map((tender) => tender.id));
  return tenders.map((tender) => ({ ...tender, bids: bids.filter((bid) => bid.tenderId === tender.id).map((bid) => withPoints(bid, tender.category)) }));
}

async function findTender(simulationId, tenderId) {
  const rows = await all(`${TENDER_SELECT} WHERE t.simulation_id = ? AND t.id = ?;`, [simulationId, tenderId]);
  const [tender] = await attachBids(rows.map(normalizeTender));
  return tender ?? null;
}

async function listTenders(simulationId, { stateId = null, statuses = null, limit = 50 } = {}) {
  const conditions = ['t.simulation_id = ?'];
  const params = [simulationId];
  if (stateId) { conditions.push('t.state_id = ?'); params.push(stateId); }
  if (statuses) { conditions.push(`t.status IN (${statuses.map(() => '?').join(', ')})`); params.push(...statuses); }
  const rows = await all(`${TENDER_SELECT} WHERE ${conditions.join(' AND ')} ORDER BY t.id DESC LIMIT ?;`, [...params, limit]);
  return attachBids(rows.map(normalizeTender));
}

async function updateTender(tenderId, { status, awardedBidId = null, contractId = null, autoAwarded = null }) {
  await run(
    `UPDATE simulation_procurement_tenders SET status = ?, awarded_bid_id = COALESCE(?, awarded_bid_id), contract_id = COALESCE(?, contract_id),
       auto_awarded = COALESCE(?, auto_awarded), updated_at = CURRENT_TIMESTAMP WHERE id = ?;`,
    [status, awardedBidId, contractId, autoAwarded === null ? null : Number(autoAwarded), tenderId]
  );
}

async function setTenderAllocation(tenderId, { groupId, holdingDistribution = null }) {
  await run('UPDATE simulation_procurement_tenders SET group_id = ?, holding_distribution = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?;',
    [groupId, holdingDistribution ? JSON.stringify(holdingDistribution) : null, tenderId]);
}

async function updateTenderBid(bidId, { status = null, score = null, projectId = null }) {
  await run(
    'UPDATE simulation_procurement_tender_bids SET status = COALESCE(?, status), score = COALESCE(?, score), project_id = COALESCE(?, project_id) WHERE id = ?;',
    [status, score, projectId, bidId]
  );
}

async function findTenderBidWithTender(simulationId, bidId) {
  const [row] = await all(`${BID_SELECT} WHERE b.simulation_id = ? AND b.id = ?;`, [simulationId, bidId]);
  if (!row) return null;
  const bid = normalizeBid(row);
  return { bid, tender: await findTender(simulationId, bid.tenderId) };
}

export { findTender, findTenderBidWithTender, insertTender, insertTenderBid, listTenders, setTenderAllocation, updateTender, updateTenderBid };

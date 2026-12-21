import { all, run } from '../config/database.js';
import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { applyContractMoney, clearFundsPending, loadContractMoney } from './simulationProcurementMoneyRepository.js';

// Ugovori, serije, rate i uplate (REQ-SW-164, REQ-SW-190).
// Invarijanta: uplaceno - vraceno = predato + escrow (uplaceno a nepredato; novac je vec kod firme) + zadrzano.
function parseJson(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (_error) {
    return fallback;
  }
}

function normalizeContractRow(row) {
  const unitPoints = resolveWeaponUnitPoints({ attack: row.product_attack, defense: row.product_defense, health: row.product_health });
  return {
    id: Number(row.id), simulationId: Number(row.simulation_id), companyId: Number(row.company_id), companyName: row.company_name ?? null,
    productId: Number(row.product_id), productName: row.product_name ?? null, category: row.category ?? null,
    unitPoints: Number.isFinite(unitPoints) ? unitPoints : null,
    negotiationId: Number(row.negotiation_id), stateId: Number(row.state_id), stateName: row.state_name ?? null,
    armyId: row.army_id === null ? null : Number(row.army_id), armyName: row.army_name ?? null, groupId: row.group_id === null ? null : Number(row.group_id),
    holdingDistribution: parseJson(row.holding_distribution, null), allocationPending: Number(row.allocation_pending ?? 0) === 1,
    quantity: Number(row.quantity), totalValue: Number(row.total_value),
    status: row.status, escrow: Number(row.escrow), paidTotal: Number(row.paid_total), refundedTotal: Number(row.refunded_total),
    fundsPending: Number(row.funds_pending ?? 0), retainedTotal: Number(row.retained_total ?? 0),
    deliveredValue: Number(row.delivered_value), penaltiesTotal: Number(row.penalties_total), signedTurn: Number(row.signed_turn),
    unpaidSinceTurn: row.unpaid_since_turn === null ? null : Number(row.unpaid_since_turn), terms: parseJson(row.terms_json, {}), version: Number(row.version)
  };
}

const CONTRACT_SELECT = `SELECT k.*, c.name AS company_name, p.name AS product_name, p.category AS category, p.attack AS product_attack, p.defense AS product_defense, p.health AS product_health, st.name AS state_name, a.name AS army_name
  FROM simulation_procurement_contracts k
  INNER JOIN simulation_companies c ON c.id = k.company_id
  INNER JOIN simulation_company_products p ON p.id = k.product_id
  INNER JOIN simulation_states st ON st.id = k.state_id
  LEFT JOIN simulation_armies a ON a.id = k.army_id`;

async function listBatches(contractIds) {
  if (contractIds.length === 0) return [];
  const rows = await all(`SELECT * FROM simulation_procurement_batches WHERE contract_id IN (${contractIds.map(() => '?').join(',')}) ORDER BY contract_id, seq;`, contractIds);
  return rows.map((row) => ({
    id: Number(row.id), contractId: Number(row.contract_id), seq: Number(row.seq), dueTurn: Number(row.due_turn), quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price), pricing: parseJson(row.pricing_json, {}), fromStock: Number(row.from_stock) === 1, status: row.status,
    readyQuantity: Number(row.ready_quantity), deliveredTurn: row.delivered_turn === null ? null : Number(row.delivered_turn),
    lateTurns: Number(row.late_turns), penaltyPaid: Number(row.penalty_paid), value: Number(row.quantity) * Number(row.unit_price),
    buyerDelayTurns: Number(row.buyer_delay_turns ?? 0)
  }));
}

async function listInstallments(contractIds) {
  if (contractIds.length === 0) return [];
  const rows = await all(`SELECT * FROM simulation_procurement_installments WHERE contract_id IN (${contractIds.map(() => '?').join(',')}) ORDER BY due_turn, contract_id, seq;`, contractIds);
  return rows.map((row) => ({
    id: Number(row.id), contractId: Number(row.contract_id), seq: Number(row.seq), dueTurn: Number(row.due_turn), amount: Number(row.amount),
    status: row.status, paidTurn: row.paid_turn === null ? null : Number(row.paid_turn)
  }));
}

async function attachSchedules(contracts) {
  const ids = contracts.map((contract) => contract.id);
  const batches = await listBatches(ids);
  const installments = await listInstallments(ids);
  return contracts.map((contract) => ({
    ...contract,
    batches: batches.filter((batch) => batch.contractId === contract.id),
    installments: installments.filter((installment) => installment.contractId === contract.id)
  }));
}

async function findContract(simulationId, contractId) {
  const [row] = await all(`${CONTRACT_SELECT} WHERE k.simulation_id = ? AND k.id = ?;`, [simulationId, contractId]);
  return row ? (await attachSchedules([normalizeContractRow(row)]))[0] : null;
}

async function findContractByNegotiation(negotiationId) {
  const [row] = await all(`${CONTRACT_SELECT} WHERE k.negotiation_id = ?;`, [negotiationId]);
  return row ? normalizeContractRow(row) : null;
}

async function listContracts(simulationId, { stateId = null, companyId = null, armyId = null, statuses = null } = {}) {
  const conditions = ['k.simulation_id = ?'];
  const params = [simulationId];
  if (stateId) { conditions.push('k.state_id = ?'); params.push(stateId); }
  if (companyId) { conditions.push('k.company_id = ?'); params.push(companyId); }
  if (armyId) { conditions.push('k.army_id = ?'); params.push(armyId); }
  if (statuses) { conditions.push(`k.status IN (${statuses.map(() => '?').join(',')})`); params.push(...statuses); }
  const rows = await all(`${CONTRACT_SELECT} WHERE ${conditions.join(' AND ')} ORDER BY k.id DESC;`, params);
  return attachSchedules(rows.map(normalizeContractRow));
}

async function insertContract(contract) {
  const result = await run(
    `INSERT INTO simulation_procurement_contracts (simulation_id, company_id, product_id, negotiation_id, state_id, army_id, group_id,
       holding_distribution, quantity, total_value, signed_turn, terms_json, allocation_pending) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [contract.simulationId, contract.companyId, contract.productId, contract.negotiationId, contract.stateId, contract.armyId ?? null,
      contract.groupId ?? null, contract.holdingDistribution ? JSON.stringify(contract.holdingDistribution) : null, contract.quantity,
      contract.totalValue, contract.signedTurn, JSON.stringify(contract.terms ?? {}), contract.allocationPending ? 1 : 0]
  );
  const contractId = Number(result.lastID);
  const batchIds = [];
  for (const batch of contract.batches) {
    const batchResult = await run(
      `INSERT INTO simulation_procurement_batches (contract_id, seq, due_turn, quantity, unit_price, pricing_json, from_stock)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [contractId, batch.seq, batch.dueTurn, batch.quantity, batch.unitPrice, JSON.stringify(batch.pricing ?? {}), batch.fromStock ? 1 : 0]
    );
    batchIds.push(Number(batchResult.lastID));
  }
  for (const installment of contract.installments) {
    await run('INSERT INTO simulation_procurement_installments (contract_id, seq, due_turn, amount) VALUES (?, ?, ?, ?);',
      [contractId, installment.seq, installment.dueTurn, installment.amount]);
  }
  return { contractId, batchIds };
}

async function setContractStatus(contractId, status, unpaidSinceTurn = undefined) {
  await run(
    `UPDATE simulation_procurement_contracts SET status = ?, unpaid_since_turn = ${unpaidSinceTurn === undefined ? 'unpaid_since_turn' : '?'}, version = version + 1 WHERE id = ?;`,
    unpaidSinceTurn === undefined ? [status, contractId] : [status, unpaidSinceTurn, contractId]
  );
}

async function updateBatch(batchId, fields) {
  const map = { status: 'status', readyQuantity: 'ready_quantity', deliveredTurn: 'delivered_turn', lateTurns: 'late_turns', penaltyPaid: 'penalty_paid', dueTurn: 'due_turn', buyerDelayTurns: 'buyer_delay_turns' };
  const entries = Object.entries(fields).filter(([key]) => map[key]);
  if (entries.length === 0) return;
  await run(`UPDATE simulation_procurement_batches SET ${entries.map(([key]) => `${map[key]} = ?`).join(', ')} WHERE id = ?;`, [...entries.map(([, value]) => value), batchId]);
}

async function updateInstallment(installmentId, { status, paidTurn = null, dueTurn = null }) {
  await run('UPDATE simulation_procurement_installments SET status = ?, paid_turn = COALESCE(?, paid_turn), due_turn = COALESCE(?, due_turn) WHERE id = ?;',
    [status, paidTurn, dueTurn, installmentId]);
}

// Idempotentna uplata/povrat/penal: ponovljeni kljuc ne upisuje drugi put.
async function insertPayment({ contractId, kind, amount, turn, idempotencyKey = null, note = '' }) {
  const result = await run(
    'INSERT OR IGNORE INTO simulation_procurement_payments (contract_id, kind, amount, turn, idempotency_key, note) VALUES (?, ?, ?, ?, ?, ?);',
    [contractId, kind, amount, turn, idempotencyKey, note]
  );
  return Number(result.changes) === 1;
}

async function listDeliveredBatches(simulationId, fromTurn) {
  const rows = await all(
    `SELECT b.delivered_turn, b.late_turns, b.quantity, b.unit_price, k.company_id, k.state_id, COALESCE(d.cost, 0) AS cost
     FROM simulation_procurement_batches b
     INNER JOIN simulation_procurement_contracts k ON k.id = b.contract_id
     LEFT JOIN simulation_procurement_deliveries d ON d.batch_id = b.id
     WHERE k.simulation_id = ? AND b.status = 'delivered' AND b.delivered_turn >= ?;`,
    [simulationId, fromTurn]
  );
  return rows.map((row) => ({
    companyId: Number(row.company_id), stateId: Number(row.state_id), deliveredTurn: Number(row.delivered_turn),
    lateTurns: Number(row.late_turns), quantity: Number(row.quantity), value: Number(row.quantity) * Number(row.unit_price), cost: Number(row.cost)
  }));
}

// Zavrseni komadi iz proizvodnje; serija postaje spremna kada su svi komadi gotovi.
async function addBatchReadyQuantity(batchId, quantity) {
  await run(
    `UPDATE simulation_procurement_batches SET ready_quantity = ready_quantity + ?,
       status = CASE WHEN ready_quantity + ? >= quantity AND status = 'pending' THEN 'ready' ELSE status END WHERE id = ?;`,
    [quantity, quantity, batchId]
  );
}

async function updateContractTerms(contractId, terms) {
  await run('UPDATE simulation_procurement_contracts SET terms_json = ?, version = version + 1 WHERE id = ?;', [JSON.stringify(terms ?? {}), contractId]);
}

// groupId = null zatvara cekanje bez izbora; predaja tada ide u Rezervu (REQ-SW-205).
async function setContractAllocation(contractId, { groupId = null, holdingDistribution = null } = {}) {
  await run(
    `UPDATE simulation_procurement_contracts SET group_id = COALESCE(?, group_id), holding_distribution = COALESCE(?, holding_distribution),
       allocation_pending = 0, version = version + 1 WHERE id = ?;`,
    [groupId, holdingDistribution ? JSON.stringify(holdingDistribution) : null, contractId]
  );
}

export {
  addBatchReadyQuantity,
  setContractAllocation,
  applyContractMoney,
  updateContractTerms,
  listDeliveredBatches,
  findContract,
  findContractByNegotiation,
  insertContract,
  insertPayment,
  listContracts,
  clearFundsPending,
  loadContractMoney,
  setContractStatus,
  updateBatch,
  updateInstallment
};

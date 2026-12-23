import { all } from '../../config/database.js';
import { OFFER_ANSWER_KIND, OFFER_KIND_LABELS } from '../../../../shared/diplomacy/index.js';

// Stavke koje su pred obračun čekale igrača. Poslije obračuna se po istim brojevima vidi koje su propale (REQ-SW-1383).
const SOURCES = {
  decision: {
    table: 'simulation_pending_decisions', note: 'result_note',
    sql: `SELECT id, summary AS title FROM simulation_pending_decisions WHERE state_id = ? AND status = 'pending' AND kind <> '${OFFER_ANSWER_KIND}';`
  },
  offer: {
    table: 'simulation_treaty_offers', note: 'result_note',
    sql: `SELECT o.id, o.kind, s.name AS from_name FROM simulation_treaty_offers o INNER JOIN simulation_states s ON s.id = o.from_state_id
           WHERE o.to_state_id = ? AND o.status = 'pending';`,
    title: (row) => `${OFFER_KIND_LABELS[row.kind] ?? row.kind}: ${row.from_name}`
  },
  unification: {
    table: 'simulation_unifications', note: 'result_note',
    sql: "SELECT id, host_name FROM simulation_unifications WHERE absorbed_state_id = ? AND status = 'pending';",
    title: (row) => `Ponuda ujedinjenja: ${row.host_name}`
  },
  negotiation: {
    table: 'simulation_procurement_negotiations', note: 'NULL',
    sql: `SELECT n.id, c.name AS company_name FROM simulation_procurement_negotiations n INNER JOIN simulation_companies c ON c.id = n.company_id
           WHERE n.state_id = ? AND n.status = 'offered';`,
    title: (row) => `Ponuda za nabavku: ${row.company_name}`
  },
  tender: {
    table: 'simulation_procurement_tenders', note: 'NULL',
    sql: "SELECT id, category, quantity FROM simulation_procurement_tenders WHERE state_id = ? AND status = 'open';",
    title: (row) => `Tender za nabavku (${row.quantity} komada)`
  }
};

// Ultimatum i poziv saveznika bez odgovora broje se kao odbijeni, ali su i oni propali jer je rok istekao.
const DEADLINE_NOTE = 'Rok istekao';

async function listOpenItems(stateId) {
  const items = [];
  for (const [type, source] of Object.entries(SOURCES)) {
    const rows = await all(source.sql, [stateId]);
    items.push(...rows.map((row) => ({ type, id: Number(row.id), title: source.title ? source.title(row) : row.title })));
  }
  return items;
}

async function listExpiredItems(items) {
  const expired = [];
  for (const item of items ?? []) {
    const { table, note } = SOURCES[item.type];
    const [row] = await all(`SELECT status, ${note} AS note FROM ${table} WHERE id = ?;`, [item.id]);
    if (row?.status === 'expired' || (row?.status === 'rejected' && row.note === DEADLINE_NOTE)) expired.push(item);
  }
  return expired;
}

export { listExpiredItems, listOpenItems };

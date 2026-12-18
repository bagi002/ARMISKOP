import { all } from '../config/database.js';

// Dogadjaji diplomatije za hroniku (REQ-SW-372): sporazumi, ultimatumi i pozivi saveznika iz istorije odnosa.
const CHRONICLE_KINDS = Object.freeze({
  treaty_signed: 55,
  treaty_broken: 80,
  treaty_expired: 25,
  alliance_notice: 45,
  ultimatum_sent: 70,
  ultimatum_accepted: 65,
  ultimatum_rejected: 70,
  alliance_joined: 65,
  alliance_refused: 60,
  // Budzetski zahtjevi KF republikama (REQ-SW-858).
  confederation_budget_request_accepted: 30,
  confederation_budget_request_ignored: 45,
  // Provjera ispunjenja zahtjeva (REQ-SW-876, REQ-SW-877).
  confederation_budget_request_fulfilled: 25,
  confederation_budget_request_partial: 30,
  confederation_budget_request_unfulfilled: 50,
  // Zahtjevi maticne drzave stvorenoj drzavi (REQ-SW-912, Issue #397).
  kin_request_accepted: 45,
  kin_request_refused: 50,
  // Rat za nezavisnost: trece drzave pomazu umjesto da ratuju (REQ-SW-906, REQ-SW-907).
  independence_aid: 40,
  independence_volunteers: 55,
  independence_withdrawal: 70,
  // Dogovor republika o izlasku iz KF (secession_pact) nije javna vijest (Issue #374, REQ-SW-892).
});

async function listTreatyChronicleEvents(simulationId, turnNumber) {
  const kinds = Object.keys(CHRONICLE_KINDS);
  const rows = await all(
    `SELECT e.id, e.kind, e.note, e.state_a_id, e.state_b_id, a.name AS state_a_name, b.name AS state_b_name
     FROM simulation_relation_events e
     INNER JOIN simulation_states a ON a.id = e.state_a_id
     INNER JOIN simulation_states b ON b.id = e.state_b_id
     WHERE e.simulation_id = ? AND e.turn_number >= ? AND e.kind IN (${kinds.map(() => '?').join(', ')})
     ORDER BY e.id;`,
    [simulationId, Math.max(0, turnNumber - 1), ...kinds]
  );
  return rows.map((row) => ({
    key: `diplo:${row.id}`,
    type: `diplo_${row.kind}`,
    category: 'politics',
    importance: CHRONICLE_KINDS[row.kind],
    payload: {
      first: { id: Number(row.state_a_id), name: row.state_a_name },
      second: { id: Number(row.state_b_id), name: row.state_b_name },
      note: row.note ?? ''
    }
  }));
}

export { listTreatyChronicleEvents };

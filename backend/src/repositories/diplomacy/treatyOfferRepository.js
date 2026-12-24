import { all, run } from '../../config/database.js';
import { isForeignToIndependenceWar } from '../independenceWar/independenceWarRulesRepository.js';

// Ponude sporazuma, ultimatumi i pozivi saveznika u rat (REQ-SW-364, REQ-SW-367, REQ-SW-368).
function mapOfferRow(row) {
  let terms = {};
  try {
    terms = JSON.parse(row.terms_json ?? '{}');
  } catch {
    terms = {};
  }
  return {
    id: Number(row.id),
    kind: row.kind,
    fromStateId: Number(row.from_state_id),
    toStateId: Number(row.to_state_id),
    terms,
    warId: row.war_id === null ? null : Number(row.war_id),
    createdTurn: Number(row.created_turn),
    deadlineTurn: Number(row.deadline_turn),
    status: row.status,
    resolvedTurn: row.resolved_turn === null ? null : Number(row.resolved_turn),
    resultNote: row.result_note ?? null
  };
}

async function insertOffer(simulationId, offer) {
  const result = await run(
    `INSERT INTO simulation_treaty_offers (simulation_id, kind, from_state_id, to_state_id, terms_json, war_id, created_turn, deadline_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      simulationId, offer.kind, offer.fromStateId, offer.toStateId, JSON.stringify(offer.terms ?? {}),
      offer.warId ?? null, offer.createdTurn, offer.deadlineTurn
    ]
  );
  return Number(result.lastID);
}

async function findOffer(simulationId, offerId) {
  const [row] = await all('SELECT * FROM simulation_treaty_offers WHERE simulation_id = ? AND id = ?;', [simulationId, offerId]);
  return row ? mapOfferRow(row) : null;
}

async function listPendingOffers(simulationId) {
  const rows = await all("SELECT * FROM simulation_treaty_offers WHERE simulation_id = ? AND status = 'pending' ORDER BY id;", [simulationId]);
  return rows.map(mapOfferRow);
}

async function listStateOffers(simulationId, stateId, limit = 30) {
  const rows = await all(
    `SELECT * FROM simulation_treaty_offers WHERE simulation_id = ? AND (from_state_id = ? OR to_state_id = ?)
     ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC LIMIT ?;`,
    [simulationId, stateId, stateId, limit]
  );
  return rows.map(mapOfferRow);
}

// Ponuda iste vrste na cekanju izmedju dvije drzave (u bilo kom smjeru).
async function findPendingOfferBetween(simulationId, kind, left, right) {
  const [row] = await all(
    `SELECT * FROM simulation_treaty_offers WHERE simulation_id = ? AND kind = ? AND status = 'pending'
       AND ((from_state_id = ? AND to_state_id = ?) OR (from_state_id = ? AND to_state_id = ?)) LIMIT 1;`,
    [simulationId, kind, left, right, right, left]
  );
  return row ? mapOfferRow(row) : null;
}

async function resolveOffer(offerId, status, turn, note = null) {
  const result = await run(
    "UPDATE simulation_treaty_offers SET status = ?, resolved_turn = ?, result_note = ? WHERE id = ? AND status = 'pending';",
    [status, turn, note, offerId]
  );
  return Number(result.changes ?? 0) > 0;
}

// Drzava koja je usla na pozvanu stranu nema na sta da odgovori: istek poziva bi je kaznio kao odbijanje (REQ-SW-735).
// Ulazak na suprotnu stranu nije prihvatanje, pa takav poziv ostaje otvoren i istice kao odbijen.
async function closeAllianceCallsOfJoiner(simulationId, { warId, stateId, side, turn, answeredOfferId = null }) {
  for (const offer of await listPendingOffers(simulationId)) {
    if (offer.kind !== 'alliance_call' || offer.warId !== Number(warId) || offer.toStateId !== stateId) continue;
    if (offer.id === answeredOfferId || (offer.terms.side === 'A' ? 'A' : 'B') !== side) continue;
    await resolveOffer(offer.id, 'accepted', turn, 'Država je već ušla u rat');
  }
}

// Poziv ciji pozivalac vise nije aktivan ucesnik rata na strani iz poziva (separatni mir, izlazak, kraj rata) je zastarjeo (REQ-SW-738).
async function isAllianceCallStale(offer) {
  const side = offer.terms?.side === 'A' ? 'A' : 'B';
  const [active] = await all(
    "SELECT id FROM simulation_war_participants WHERE war_id = ? AND state_id = ? AND side = ? AND status = 'active' LIMIT 1;",
    [offer.warId, offer.fromStateId, side]
  );
  // Poziv u rat za nezavisnost / ustanak trecoj drzavi zastarijeva bez kazne: ona salje pomoc (REQ-SW-905).
  return !active || isForeignToIndependenceWar(offer.warId, offer.toStateId);
}

// Zatvara otvorene pozive rata zastarjele izlaskom pozivaoca: 'expired' bez kazne za primaoca.
async function closeStaleAllianceCalls(warId, turn) {
  const rows = await all("SELECT * FROM simulation_treaty_offers WHERE war_id = ? AND kind = 'alliance_call' AND status = 'pending';", [Number(warId)]);
  for (const offer of rows.map(mapOfferRow)) {
    if (await isAllianceCallStale(offer)) await resolveOffer(offer.id, 'expired', turn, 'Pozivalac više nije na strani poziva');
  }
}

export { closeAllianceCallsOfJoiner, closeStaleAllianceCalls, isAllianceCallStale, findOffer, findPendingOfferBetween, insertOffer, listPendingOffers, listStateOffers, mapOfferRow, resolveOffer };

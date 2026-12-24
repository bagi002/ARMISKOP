import { SECESSION_OUTCOMES } from '../../../shared/confederation/index.js';
import { formatMoney } from '../chronicle/chronicleFormat.js';
import { all } from '../config/database.js';
import { listPeaceDetails } from './simulationChroniclePeaceDetailsRepository.js';

// Diplomatski tok ratova za hroniku: mir i primirje sa uslovima, ulazak i izlazak iz rata, godisnjice (REQ-SW-281).
const TURNS_PER_YEAR = 4;
const TERM_LIMIT = 6;
const TERRITORY_KINDS = new Set(['territory_transfer', 'territory_restoration']);

function placeholders(ids) {
  return ids.map(() => '?').join(', ');
}

function cellCount(value) {
  try {
    const cells = JSON.parse(value ?? '[]');
    return Array.isArray(cells) ? cells.length : 0;
  } catch {
    return 0;
  }
}

function describeClause(row) {
  const from = row.from_state_name_snapshot ?? '';
  const to = row.to_state_name_snapshot ?? '';
  const kind = row.clause_kind;
  if (kind === 'reparation') return `${from} plaća reparacije strani ${to}: ${formatMoney(Number(row.amount) || 0)} u ${Number(row.installment_count) || 1} rata`;
  if (kind === 'territory_transfer') return `${from} ustupa teritoriju strani ${to}${cellCount(row.map_cells) ? ` (${cellCount(row.map_cells)} polja)` : ''}`;
  if (kind === 'territory_restoration') return `Teritorija se vraća: ${from} -> ${to}`;
  if (kind === 'confederation_withdrawal') return `${row.member_state_name_snapshot ?? from} izlazi iz konfederacije`;
  return row.title || row.description || null;
}

async function listPeaceTerms(agreementIds, structuredTerritory = new Set()) {
  if (!agreementIds.length) return new Map();
  const rows = await all(
    `SELECT agreement_id, clause_kind, title, description, from_state_name_snapshot, to_state_name_snapshot,
       amount, installment_count, member_state_name_snapshot, map_cells
     FROM simulation_war_peace_clauses WHERE agreement_id IN (${placeholders(agreementIds)})
     ORDER BY agreement_id, sequence_number;`,
    agreementIds
  );
  const terms = new Map();
  rows.forEach((row) => {
    const text = describeClause(row);
    if (!text || (structuredTerritory.has(Number(row.agreement_id)) && TERRITORY_KINDS.has(row.clause_kind))) return;
    const list = terms.get(Number(row.agreement_id)) ?? [];
    if (list.length < TERM_LIMIT) list.push(text);
    terms.set(Number(row.agreement_id), list);
  });
  return terms;
}

function peaceEvent(row, terms, details = {}) {
  const ceasefire = row.agreement_type === 'ceasefire';
  const endedWar = Number(row.ended_war) === 1;
  return {
    key: `peace:${row.id}`,
    type: ceasefire ? 'ceasefire' : 'peace',
    category: 'politics',
    importance: endedWar ? 85 : 60,
    payload: {
      warId: Number(row.war_id),
      warName: row.war_name,
      agreementName: row.name,
      sideA: row.side_a_name,
      sideB: row.side_b_name,
      endedWar,
      untilTurn: row.ceasefire_until_turn_number === null ? null : Number(row.ceasefire_until_turn_number),
      months: row.ceasefire_duration_months === null ? null : Number(row.ceasefire_duration_months),
      principle: row.territorial_principle ?? null,
      territory: details.territory ?? [],
      obligations: details.obligations ?? [],
      warTurns: row.war_end_turn === null || row.war_end_turn === undefined ? null : Math.max(0, Number(row.war_end_turn) - Number(row.war_start_turn)),
      losses: details.losses ?? null,
      terms: [
        ...(endedWar && row.war_outcome ? [SECESSION_OUTCOMES[row.war_outcome]] : []),
        ...(terms.get(Number(row.id)) ?? [])
      ].slice(0, TERM_LIMIT)
    }
  };
}

async function listPeaceEvents(simulationId, fromTurn) {
  const rows = await all(
    `SELECT p.id, p.name, p.war_id, p.ended_war, p.agreement_type, p.ceasefire_until_turn_number, p.ceasefire_duration_months,
       w.name AS war_name, w.side_a_name, w.side_b_name, c.war_outcome, p.territorial_principle, w.start_turn_number AS war_start_turn, w.end_turn_number AS war_end_turn
     FROM simulation_war_peace_agreements p INNER JOIN simulation_wars w ON w.id = p.war_id
     LEFT JOIN simulation_independence_crises c ON c.simulation_id = p.simulation_id AND c.war_id = p.war_id
     WHERE p.simulation_id = ? AND p.signed_turn_number >= ?;`,
    [simulationId, fromTurn]
  );
  const details = await listPeaceDetails(simulationId, rows);
  const structured = new Set([...details].filter(([, item]) => item.territory.length).map(([id]) => id));
  const terms = await listPeaceTerms(rows.map((row) => Number(row.id)), structured);
  return rows.map((row) => peaceEvent(row, terms, details.get(Number(row.id))));
}

async function listCeasefireEndEvents(simulationId, fromTurn, turnNumber) {
  const rows = await all(
    `SELECT p.id, p.name, p.war_id, w.name AS war_name, w.side_a_name, w.side_b_name
     FROM simulation_war_peace_agreements p INNER JOIN simulation_wars w ON w.id = p.war_id
     WHERE p.simulation_id = ? AND p.agreement_type = 'ceasefire' AND w.status = 'active'
       AND p.ceasefire_until_turn_number >= ? AND p.ceasefire_until_turn_number <= ?;`,
    [simulationId, fromTurn, turnNumber]
  );
  return rows.map((row) => ({
    key: `ceasefire_end:${row.id}`,
    type: 'ceasefire_end',
    category: 'war',
    importance: 50,
    payload: { warId: Number(row.war_id), warName: row.war_name, agreementName: row.name, sideA: row.side_a_name, sideB: row.side_b_name }
  }));
}

function participantPayload(row) {
  return {
    warId: Number(row.war_id),
    warName: row.war_name,
    state: { id: row.state_id === null ? null : Number(row.state_id), name: row.state_name_snapshot },
    sideName: row.side === 'A' ? row.side_a_name : row.side_b_name,
    enemyName: row.side === 'A' ? row.side_b_name : row.side_a_name,
    reason: row.exit_reason ?? null
  };
}

const PARTICIPANT_SELECT = `SELECT p.id, p.war_id, p.state_id, p.state_name_snapshot, p.side, p.exit_reason,
    w.name AS war_name, w.side_a_name, w.side_b_name
  FROM simulation_war_participants p INNER JOIN simulation_wars w ON w.id = p.war_id`;

// Ulazak u vec zapocet rat; ucesnici od pocetka rata su deo vesti o objavi rata.
async function listParticipantEvents(simulationId, fromTurn) {
  const joined = await all(
    `${PARTICIPANT_SELECT} WHERE p.simulation_id = ? AND p.joined_turn_number >= ? AND p.joined_turn_number > w.start_turn_number;`,
    [simulationId, fromTurn]
  );
  const exited = await all(
    `${PARTICIPANT_SELECT} WHERE p.simulation_id = ? AND p.status = 'exited' AND p.exited_turn_number >= ?
       AND p.peace_agreement_id IS NULL AND w.status = 'active';`,
    [simulationId, fromTurn]
  );
  return [
    ...joined.map((row) => ({ key: `war_joined:${row.id}`, type: 'war_joined', category: 'war', importance: 65, payload: participantPayload(row) })),
    ...exited.map((row) => ({ key: `war_exit:${row.id}`, type: 'war_exit', category: 'war', importance: 55, payload: participantPayload(row) }))
  ];
}

async function listWarAnniversaryEvents(simulationId, turnNumber) {
  const rows = await all(
    `SELECT id, name, side_a_name, side_b_name, start_turn_number FROM simulation_wars
     WHERE simulation_id = ? AND status = 'active' AND start_turn_number < ?;`,
    [simulationId, turnNumber]
  );
  return rows
    .filter((row) => (turnNumber - Number(row.start_turn_number)) % TURNS_PER_YEAR === 0)
    .map((row) => {
      const years = (turnNumber - Number(row.start_turn_number)) / TURNS_PER_YEAR;
      return {
        key: `war_anniversary:${row.id}:${turnNumber}`,
        type: 'war_anniversary',
        category: 'war',
        importance: 35 + Math.min(10, years * 2),
        payload: { warId: Number(row.id), warName: row.name, sideA: row.side_a_name, sideB: row.side_b_name, years }
      };
    });
}

async function listWarDiplomacyEvents(simulationId, turnNumber) {
  const fromTurn = Math.max(0, turnNumber - 1);
  return [
    ...(await listPeaceEvents(simulationId, fromTurn)),
    ...(await listCeasefireEndEvents(simulationId, fromTurn, turnNumber)),
    ...(await listParticipantEvents(simulationId, fromTurn)),
    ...(await listWarAnniversaryEvents(simulationId, turnNumber))
  ];
}

export { listWarDiplomacyEvents };

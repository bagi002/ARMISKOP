import { all, run } from '../../config/database.js';
import {
  RELATION_DECAY_SHARE,
  RELATION_MAX,
  RELATION_MIN,
  relationKey,
  relationPair
} from '../../../../shared/diplomacy/index.js';
import { cachedInPhase } from '../cache/phaseCache.js';
import { adjustReputation } from './reputationRepository.js';

// Odnosi parova drzava i istorija dogadjaja (REQ-SW-361). U dogadjaju je state_a_id akter
// (njemu ide promjena reputacije), a state_b_id druga strana odnosa.
async function findTurnNumber(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return Number(row?.turn_number ?? 0);
}

async function adjustRelation(simulationId, left, right, delta, turn) {
  const change = Number(delta) || 0;
  if (change === 0 || left === null || right === null || Number(left) === Number(right)) return;
  const [a, b] = relationPair(left, right);
  await run(
    `INSERT INTO simulation_relations (simulation_id, state_a_id, state_b_id, value, updated_turn)
     VALUES (?, ?, ?, MAX(?, MIN(?, ROUND(?, 2))), ?)
     ON CONFLICT (simulation_id, state_a_id, state_b_id)
     DO UPDATE SET value = MAX(?, MIN(?, ROUND(value + ?, 2))), updated_turn = excluded.updated_turn;`,
    [simulationId, a, b, RELATION_MIN, RELATION_MAX, change, turn, RELATION_MIN, RELATION_MAX, change]
  );
}

// Pocetni odnos iz scenarija mape (REQ-SW-606): apsolutna vrijednost para, bez dogadjaja i reputacije.
async function setRelationValue(simulationId, left, right, value, turn) {
  if (left === null || right === null || Number(left) === Number(right)) return;
  const [a, b] = relationPair(left, right);
  const clamped = Math.max(RELATION_MIN, Math.min(RELATION_MAX, Math.round(Number(value) * 100) / 100));
  await run(
    `INSERT INTO simulation_relations (simulation_id, state_a_id, state_b_id, value, updated_turn)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (simulation_id, state_a_id, state_b_id) DO UPDATE SET value = excluded.value, updated_turn = excluded.updated_turn;`,
    [simulationId, a, b, clamped, turn]
  );
}

// Upis dogadjaja; ref_key sprjecava ponovnu primjenu istog dogadjaja. Vraca da li je primijenjen.
async function applyDiplomacyEvent(simulationId, event) {
  const turn = event.turn ?? (await findTurnNumber(simulationId));
  const relationDelta = Number(event.relationDelta ?? 0);
  const reputationDelta = Number(event.reputationDelta ?? 0);
  const result = await run(
    `INSERT OR IGNORE INTO simulation_relation_events
       (simulation_id, turn_number, state_a_id, state_b_id, kind, relation_delta, reputation_delta, note, ref_key)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      simulationId, turn, Number(event.stateAId), event.stateBId === null || event.stateBId === undefined ? null : Number(event.stateBId),
      event.kind, relationDelta, reputationDelta, event.note ?? '', event.refKey ?? null
    ]
  );
  if (Number(result.changes ?? 0) === 0) return false;
  if (relationDelta !== 0 && event.stateBId !== null && event.stateBId !== undefined) {
    await adjustRelation(simulationId, event.stateAId, event.stateBId, relationDelta, turn);
  }
  if (reputationDelta !== 0) await adjustReputation(simulationId, event.stateAId, reputationDelta);
  return true;
}

async function decayRelations(simulationId, turn) {
  const factor = 1 - RELATION_DECAY_SHARE;
  await run(
    `UPDATE simulation_relations
     SET value = CASE WHEN ABS(value * ?) < 0.5 THEN 0 ELSE ROUND(value * ?, 2) END, updated_turn = ?
     WHERE simulation_id = ?;`,
    [factor, factor, turn, simulationId]
  );
  await run('DELETE FROM simulation_relations WHERE simulation_id = ? AND value = 0;', [simulationId]);
}

async function listRelationRows(simulationId) {
  const rows = await all('SELECT state_a_id, state_b_id, value FROM simulation_relations WHERE simulation_id = ?;', [simulationId]);
  return rows.map((row) => ({ stateAId: Number(row.state_a_id), stateBId: Number(row.state_b_id), value: Number(row.value) }));
}

function loadRelationLookup(simulationId) {
  return cachedInPhase(`relationOf:${simulationId}`, async () => {
    const values = new Map((await listRelationRows(simulationId)).map((row) => [relationKey(row.stateAId, row.stateBId), row.value]));
    return (left, right) => values.get(relationKey(left, right)) ?? 0;
  });
}

function mapEventRow(row) {
  return {
    id: Number(row.id),
    turnNumber: Number(row.turn_number),
    stateAId: Number(row.state_a_id),
    stateBId: row.state_b_id === null ? null : Number(row.state_b_id),
    kind: row.kind,
    relationDelta: Number(row.relation_delta),
    reputationDelta: Number(row.reputation_delta),
    note: row.note
  };
}

async function listRelationEvents(simulationId, { stateId = null, limit = 40, fromTurn = null, kinds = null, excludeKinds = null } = {}) {
  const filters = ['simulation_id = ?'];
  const params = [simulationId];
  if (stateId !== null) {
    filters.push('(state_a_id = ? OR state_b_id = ?)');
    params.push(stateId, stateId);
  }
  if (fromTurn !== null) {
    filters.push('turn_number >= ?');
    params.push(fromTurn);
  }
  if (kinds?.length) {
    filters.push(`kind IN (${kinds.map(() => '?').join(', ')})`);
    params.push(...kinds);
  } else {
    // Zapis poteza pripreme za nezavisnost (REQ-SW-896) je brojac, ne vijest za dnevnik odnosa.
    filters.push("kind <> 'secession_preparation'");
  }
  if (excludeKinds?.length) {
    filters.push(`kind NOT IN (${excludeKinds.map(() => '?').join(', ')})`);
    params.push(...excludeKinds);
  }
  const rows = await all(
    `SELECT * FROM simulation_relation_events WHERE ${filters.join(' AND ')} ORDER BY id DESC LIMIT ?;`,
    [...params, limit]
  );
  return rows.map(mapEventRow);
}

export { adjustRelation, applyDiplomacyEvent, decayRelations, findTurnNumber, listRelationEvents, listRelationRows, loadRelationLookup, mapEventRow, setRelationValue };

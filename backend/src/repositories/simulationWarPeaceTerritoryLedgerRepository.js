import { all, run } from '../config/database.js';
import { conflictError } from '../services/warErrors.js';

function addMovementDelta(deltaByStateId, fromStateId, toStateId, amount) {
  const fromId = Number(fromStateId);
  const toId = Number(toStateId);
  const moved = Number(amount);

  if (fromId <= 0 || toId <= 0 || moved <= 0) return;
  deltaByStateId.set(fromId, (deltaByStateId.get(fromId) ?? 0) - moved);
  deltaByStateId.set(toId, (deltaByStateId.get(toId) ?? 0) + moved);
}

async function calculateWarTerritoryDelta(warId, excludedAgreementId) {
  const [battleRows, movementRows] = await Promise.all([
    all(
      `SELECT attacker_state_id, defender_state_id, territory_transfer
       FROM simulation_battles
       WHERE war_id = ? AND status = 'completed' AND territory_transfer != 0;`,
      [warId]
    ),
    all(
      `SELECT from_state_id, to_state_id, amount
       FROM simulation_war_peace_territory_movements
       WHERE war_id = ? AND agreement_id != ? ORDER BY agreement_id ASC, id ASC;`,
      [warId, excludedAgreementId]
    )
  ]);
  const deltaByStateId = new Map();

  for (const battle of battleRows) {
    const moved = Number(battle.territory_transfer);
    if (moved > 0) {
      addMovementDelta(deltaByStateId, battle.defender_state_id, battle.attacker_state_id, moved);
    } else {
      addMovementDelta(deltaByStateId, battle.attacker_state_id, battle.defender_state_id, Math.abs(moved));
    }
  }

  for (const movement of movementRows) {
    addMovementDelta(deltaByStateId, movement.from_state_id, movement.to_state_id, movement.amount);
  }

  return deltaByStateId;
}

function buildRestorationPlan(deltaByStateId) {
  const donors = [...deltaByStateId]
    .filter(([, delta]) => delta > 0)
    .map(([stateId, delta]) => ({ stateId, remaining: delta }))
    .sort((left, right) => left.stateId - right.stateId);
  const receivers = [...deltaByStateId]
    .filter(([, delta]) => delta < 0)
    .map(([stateId, delta]) => ({ stateId, remaining: Math.abs(delta) }))
    .sort((left, right) => left.stateId - right.stateId);
  const plan = [];
  let donorIndex = 0;
  let receiverIndex = 0;

  while (donorIndex < donors.length && receiverIndex < receivers.length) {
    const donor = donors[donorIndex];
    const receiver = receivers[receiverIndex];
    const amount = Math.min(donor.remaining, receiver.remaining);
    plan.push({ fromStateId: donor.stateId, toStateId: receiver.stateId, amount });
    donor.remaining -= amount;
    receiver.remaining -= amount;
    if (donor.remaining === 0) donorIndex += 1;
    if (receiver.remaining === 0) receiverIndex += 1;
  }

  return plan;
}

async function loadStateRows(simulationId, stateIds) {
  if (stateIds.length === 0) return new Map();
  const placeholders = stateIds.map(() => '?').join(', ');
  const rows = await all(
    `SELECT id, name, territories FROM simulation_states
     WHERE simulation_id = ? AND id IN (${placeholders});`,
    [simulationId, ...stateIds]
  );
  return new Map(rows.map((row) => [Number(row.id), row]));
}

async function ensureDonorAvailability(simulationId, plan, error = {}) {
  const requiredByStateId = new Map();
  for (const movement of plan) {
    requiredByStateId.set(
      movement.fromStateId,
      (requiredByStateId.get(movement.fromStateId) ?? 0) + movement.amount
    );
  }

  for (const [stateId, required] of requiredByStateId) {
    const [row] = await all(
      `SELECT s.territories - COALESCE(SUM(
         CASE WHEN b.attacker_state_id = s.id THEN b.backline_territory ELSE 0 END +
         CASE WHEN b.defender_state_id = s.id THEN b.target_territory ELSE 0 END
       ), 0) AS available
       FROM simulation_states s
       LEFT JOIN simulation_battles b ON b.simulation_id = s.simulation_id AND b.status = 'active'
       WHERE s.simulation_id = ? AND s.id = ? GROUP BY s.id;`,
      [simulationId, stateId]
    );

    if (!row || Number(row.available) < required) {
      throw conflictError(
        error.message ?? 'Neto dobitnik nema dovoljno nerezervisane teritorije za ponistavanje promena.',
        error.code ?? 'peace_territory_restoration_unavailable'
      );
    }
  }
}

async function recordTerritoryMovement(context, clauseId, movementSequence, kind, movement, stateRowsById) {
  const fromState = stateRowsById.get(movement.fromStateId);
  const toState = stateRowsById.get(movement.toStateId);
  await run(
    `INSERT INTO simulation_war_peace_territory_movements (
       simulation_id, war_id, agreement_id, clause_id, movement_sequence, movement_kind,
       from_state_id, to_state_id, from_state_name_snapshot, to_state_name_snapshot, amount
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [context.simulationId, context.warId, context.agreementId, clauseId, movementSequence, kind,
      movement.fromStateId, movement.toStateId, fromState.name, toState.name, movement.amount]
  );
}

export {
  buildRestorationPlan,
  calculateWarTerritoryDelta,
  ensureDonorAvailability,
  loadStateRows,
  recordTerritoryMovement
};

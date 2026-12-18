import { all, run } from '../config/database.js';
import { resolveCeasefireEnd } from '../combat/warLifecyclePolicy.js';
import { settleBattle } from './simulationBattleSettlementRepository.js';
import { clearReleasedParticipantOrders } from './movement/releasedOrderRepository.js';

// releaseReason: 'peace_agreement' (mir) ili 'foreign_withdrawal' (povlacenje trece drzave, Issue #409).
async function releaseParticipantEngagements(warId, participantIds, turnNumber, releaseReason = 'peace_agreement') {
  if (participantIds.length === 0) {
    return;
  }

  const placeholders = participantIds.map(() => '?').join(', ');
  await run(
    `
      UPDATE simulation_battle_engagements
      SET status = 'released', released_turn_number = ?, release_reason = ?
      WHERE status = 'active'
        AND participant_id IN (${placeholders})
        AND battle_id IN (SELECT id FROM simulation_battles WHERE war_id = ? AND status = 'active');
    `,
    [turnNumber, releaseReason, ...participantIds, warId]
  );
  await clearReleasedParticipantOrders(participantIds, turnNumber);
}

async function markParticipantsExited(participantIds, agreementId, simulation, exitReason) {
  const placeholders = participantIds.map(() => '?').join(', ');
  await run(
    `
      UPDATE simulation_war_participants
      SET
        status = 'exited',
        exited_turn_number = ?,
        exited_year = ?,
        exited_month = ?,
        exit_reason = ?,
        peace_agreement_id = ?
      WHERE id IN (${placeholders});
    `,
    [simulation.turnNumber, simulation.currentYear, simulation.currentMonth, exitReason, agreementId, ...participantIds]
  );
}

async function countActiveEngagementsBySide(battleId) {
  const rows = await all(
    `
      SELECT side, COUNT(*) AS engagement_count
      FROM simulation_battle_engagements
      WHERE battle_id = ? AND status = 'active'
      GROUP BY side;
    `,
    [battleId]
  );
  const countsBySide = { attacker: 0, defender: 0 };

  for (const row of rows) {
    countsBySide[row.side] = Number(row.engagement_count);
  }

  return countsBySide;
}

async function settleBattlesAffectedByExits(warId, exitedParticipantIds, simulation, completionReason = 'peace_agreement') {
  const exitedIds = new Set(exitedParticipantIds.map(Number));
  const battleRows = await all(
    `
      SELECT *
      FROM simulation_battles
      WHERE war_id = ? AND status = 'active'
      ORDER BY id ASC;
    `,
    [warId]
  );
  const settledBattleIds = [];

  for (const battleRow of battleRows) {
    const leadingActorExited =
      exitedIds.has(Number(battleRow.attacker_participant_id)) || exitedIds.has(Number(battleRow.defender_participant_id));
    const engagementCounts = await countActiveEngagementsBySide(Number(battleRow.id));
    const sideWithoutForces = engagementCounts.attacker === 0 || engagementCounts.defender === 0;

    if (leadingActorExited || sideWithoutForces) {
      await settleBattle(battleRow, { completionReason, simulation });
      settledBattleIds.push(Number(battleRow.id));
    }
  }

  return settledBattleIds;
}

async function insertPeaceAgreement(simulationId, warId, payload, simulation, endedWar) {
  const ceasefireEnd =
    payload.scope === 'ceasefire' ? resolveCeasefireEnd(simulation, payload.ceasefireDurationMonths) : null;
  const insertResult = await run(
    `
      INSERT INTO simulation_war_peace_agreements (
        simulation_id,
        war_id,
        name,
        description,
        scope,
        agreement_type,
        ceasefire_duration_months,
        ceasefire_until_turn_number,
        ceasefire_until_year,
        ceasefire_until_month,
        signed_turn_number,
        signed_year,
        signed_month,
        ended_war,
        territorial_principle
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      simulationId,
      warId,
      payload.name,
      payload.description,
      payload.scope === 'ceasefire' ? 'partial' : payload.scope,
      payload.scope,
      payload.ceasefireDurationMonths,
      ceasefireEnd?.turnNumber ?? null,
      ceasefireEnd?.year ?? null,
      ceasefireEnd?.month ?? null,
      simulation.turnNumber,
      simulation.currentYear,
      simulation.currentMonth,
      endedWar ? 1 : 0,
      payload.territorialPrinciple ?? null
    ]
  );

  return Number(insertResult.lastID);
}

async function insertPeaceParties(simulationId, agreementId, participantRowById, entries) {
  for (const { participantId, role } of entries) {
    const participantRow = participantRowById.get(Number(participantId));

    await run(
      `
        INSERT OR IGNORE INTO simulation_war_peace_parties (
          simulation_id,
          agreement_id,
          participant_id,
          side,
          state_name_snapshot,
          role
        )
        VALUES (?, ?, ?, ?, ?, ?);
      `,
      [simulationId, agreementId, Number(participantId), participantRow.side, participantRow.state_name_snapshot, role]
    );
  }
}

export {
  insertPeaceAgreement,
  insertPeaceParties,
  markParticipantsExited,
  releaseParticipantEngagements,
  settleBattlesAffectedByExits
};

import { all, run } from '../config/database.js';
import { validationError } from '../services/warErrors.js';
import { settleBattle } from './simulationBattleSettlementRepository.js';
import { settleContactBattle } from './contactBattles/contactBattleEndRepository.js';
import { assignBattleRetreats } from './contactBattles/contactRetreatRepository.js';
import { bumpBattleVersion, loadActiveBattleContext, withTransaction } from './simulationWarWriteHelpers.js';

async function listActiveBattleEngagements(battleId) {
  return all(
    `
      SELECT id, side, group_id, group_name_snapshot
      FROM simulation_battle_engagements
      WHERE battle_id = ? AND status = 'active'
      ORDER BY id ASC;
    `,
    [battleId]
  );
}

function validateActiveSideEngagements(engagementRows, side, groupIds) {
  const engagementByGroupId = new Map(
    engagementRows
      .filter((engagement) => engagement.side === side && engagement.group_id !== null)
      .map((engagement) => [Number(engagement.group_id), engagement])
  );

  for (const groupId of groupIds) {
    if (!engagementByGroupId.has(groupId)) {
      throw validationError(
        'Izabrana jedinica nije aktivno angažovana na traženoj strani ove bitke.',
        'unit_not_active_on_battle_side'
      );
    }
  }

  return groupIds.map((groupId) => engagementByGroupId.get(groupId));
}

async function releaseSelectedEngagements(engagementRows, turnNumber) {
  const engagementIds = engagementRows.map((engagement) => Number(engagement.id));
  const placeholders = engagementIds.map(() => '?').join(', ');

  await run(
    `
      UPDATE simulation_battle_engagements
      SET
        status = 'released',
        released_turn_number = ?,
        release_reason = 'voluntary_withdrawal'
      WHERE id IN (${placeholders}) AND status = 'active';
    `,
    [turnNumber, ...engagementIds]
  );
}

async function resolveRemainingSideStrength(battleId, side) {
  const [row] = await all(
    `
      SELECT
        COUNT(DISTINCT e.id) AS engagement_count,
        COALESCE(SUM(CASE WHEN s.quantity > 0 THEN s.quantity ELSE 0 END), 0) AS weapon_quantity
      FROM simulation_battle_engagements e
      LEFT JOIN simulation_army_weapon_stacks s ON s.group_id = e.group_id
      WHERE e.battle_id = ? AND e.side = ? AND e.status = 'active';
    `,
    [battleId, side]
  );

  return {
    engagementCount: Number(row?.engagement_count ?? 0),
    weaponQuantity: Number(row?.weapon_quantity ?? 0)
  };
}

// Bitka susreta (REQ-SW-356): povucene jedinice dobijaju dobrovoljno povlacenje bar retreatKm od centra
// (i kada dolazi iz naredjenja "Povlacenje" sa mape); strana bez jedinica gubi.
async function applyBattleWithdrawal(simulationId, warId, battleId, payload, { assignRetreat = true } = {}) {
  const { simulation, battleRow } = await loadActiveBattleContext(
    simulationId,
    warId,
    battleId,
    payload.expectedVersion
  );
  const engagementRows = await listActiveBattleEngagements(battleId);
  const selectedEngagements = validateActiveSideEngagements(engagementRows, payload.side, payload.groupIds);

  await releaseSelectedEngagements(selectedEngagements, simulation.turnNumber);
  const isContact = battleRow.origin === 'contact';
  if (isContact && assignRetreat) {
    await assignBattleRetreats(simulationId, {
      groupIds: payload.groupIds, centerCell: Number(battleRow.map_center_cell), battleId: Number(battleRow.id), forced: false
    });
  }

  const remainingStrength = await resolveRemainingSideStrength(battleId, payload.side);
  const completionReason = `${payload.side}_withdrawal`;

  if (remainingStrength.engagementCount === 0 || remainingStrength.weaponQuantity === 0) {
    if (isContact) await settleContactBattle(battleRow, { completionReason, simulation, loserRole: payload.side });
    else await settleBattle(battleRow, { completionReason, simulation });
  } else {
    await bumpBattleVersion(battleId);
  }

  return Number(battleRow.id);
}

function withdrawBattleUnits(simulationId, warId, battleId, payload, options) {
  return withTransaction(() => applyBattleWithdrawal(simulationId, warId, battleId, payload, options));
}

export { applyBattleWithdrawal, resolveRemainingSideStrength, validateActiveSideEngagements, withdrawBattleUnits };

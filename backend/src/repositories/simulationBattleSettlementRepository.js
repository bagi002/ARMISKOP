import { all, run } from '../config/database.js';
import { resolveTerritorySettlement, normalizeDefeatedFront } from '../combat/territoryPolicy.js';
import { parseJson } from '../models/simulationMapModel.js';
import { finalizeMapWarChanges, transferMapTerritory } from './simulationMapMutationRepository.js';

async function applyTerritoryTransfer(gainingStateId, losingStateId, amount) {
  if (amount <= 0 || gainingStateId === null || losingStateId === null) {
    return 0;
  }

  const [losingStateRow] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [losingStateId]);
  const transferable = Math.max(0, Math.min(amount, Number(losingStateRow?.territories ?? 0)));

  if (transferable === 0) {
    return 0;
  }

  await run('UPDATE simulation_states SET territories = territories - ? WHERE id = ?;', [transferable, losingStateId]);
  await run('UPDATE simulation_states SET territories = territories + ? WHERE id = ?;', [transferable, gainingStateId]);

  return transferable;
}

async function releaseBattleEngagements(battleId, turnNumber, releaseReason = 'battle_completed') {
  await run(
    `
      UPDATE simulation_battle_engagements
      SET
        status = 'released',
        released_turn_number = ?,
        release_reason = COALESCE(release_reason, ?)
      WHERE battle_id = ? AND status = 'active';
    `,
    [turnNumber, releaseReason, battleId]
  );
}

async function settleBattle(battleRow, { completionReason, simulation, allowTerritoryOverride = false }) {
  const frontPosition = allowTerritoryOverride ? Number(battleRow.front_position)
    : normalizeDefeatedFront(Number(battleRow.front_position), completionReason);
  const settlement = resolveTerritorySettlement(frontPosition);
  const gainingStateId =
    settlement.gainingRole === 'attacker'
      ? battleRow.attacker_state_id
      : settlement.gainingRole === 'defender'
        ? battleRow.defender_state_id
        : null;
  const losingStateId =
    settlement.losingRole === 'attacker'
      ? battleRow.attacker_state_id
      : settlement.losingRole === 'defender'
        ? battleRow.defender_state_id
        : null;

  const transferredTerritory = await applyTerritoryTransfer(gainingStateId, losingStateId, settlement.amount);
  if (transferredTerritory > 0) {
    await transferMapTerritory({
      simulationId: Number(battleRow.simulation_id),
      fromStateId: Number(losingStateId),
      toStateId: Number(gainingStateId),
      preferredCells: parseJson(settlement.gainingRole === 'attacker' ? battleRow.map_target_cells : battleRow.map_backline_cells, [])
    });
  }

  await releaseBattleEngagements(Number(battleRow.id), simulation.turnNumber);
  await run(
    `
      UPDATE simulation_battles
      SET
        status = 'completed',
        front_position = ?,
        completion_reason = ?,
        outcome = ?,
        territory_transfer = ?,
        end_turn_number = ?,
        end_year = ?,
        end_month = ?,
        version = version + 1
      WHERE id = ?;
    `,
    [
      frontPosition,
      completionReason,
      settlement.outcome,
      settlement.gainingRole === 'defender' ? -transferredTerritory : transferredTerritory,
      simulation.turnNumber,
      simulation.currentYear,
      simulation.currentMonth,
      Number(battleRow.id)
    ]
  );

  return { outcome: settlement.outcome, transferredTerritory };
}

async function settleWarBattles(warId, { completionReason, simulation }) {
  const battleRows = await all(
    `
      SELECT *
      FROM simulation_battles
      WHERE war_id = ? AND status = 'active'
      ORDER BY id ASC;
    `,
    [warId]
  );

  for (const battleRow of battleRows) {
    await settleBattle(battleRow, { completionReason, simulation });
  }

  return battleRows.length;
}

async function completeWar(warId, { completionReason, simulation, exitReason, finalizeMap = true }) {
  await settleWarBattles(warId, { completionReason: 'war_completed', simulation });

  await run(
    `
      UPDATE simulation_war_participants
      SET
        status = 'exited',
        exited_turn_number = ?,
        exited_year = ?,
        exited_month = ?,
        exit_reason = COALESCE(exit_reason, ?)
      WHERE war_id = ? AND status = 'active';
    `,
    [simulation.turnNumber, simulation.currentYear, simulation.currentMonth, exitReason, warId]
  );

  await run(
    `
      UPDATE simulation_wars
      SET
        status = 'completed',
        completion_reason = ?,
        end_turn_number = ?,
        end_year = ?,
        end_month = ?,
        version = version + 1
      WHERE id = ?;
    `,
    [completionReason, simulation.turnNumber, simulation.currentYear, simulation.currentMonth, warId]
  );

  const [warRow] = await all('SELECT simulation_id FROM simulation_wars WHERE id = ?;', [warId]);
  if (warRow && finalizeMap) await finalizeMapWarChanges(Number(warRow.simulation_id));
}

export { completeWar, releaseBattleEngagements, settleBattle, settleWarBattles };

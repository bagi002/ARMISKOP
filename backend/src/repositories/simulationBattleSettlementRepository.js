import { all, run } from '../config/database.js';
import { closeStaleAllianceCalls } from './diplomacy/treatyOfferRepository.js';
import { resolveTerritorySettlement, normalizeDefeatedFront } from '../combat/territoryPolicy.js';
import { parseJson } from '../models/simulationMapModel.js';
import { returnAlliedTerritory } from './simulationAlliedTerritoryRepository.js';
import { syncSimulationCities } from './simulationCitySeedRepository.js';
import { finalizeMapWarChanges } from './simulationMapFinalizeRepository.js';
import { transferMapTerritory } from './simulationMapMutationRepository.js';
import { settleContactBattle } from './contactBattles/contactBattleEndRepository.js';
import { clearReleasedBattleOrders } from './movement/releasedOrderRepository.js';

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

function resolveGainingWarSide(battleRow, gainingRole) {
  const attackerSide = battleRow.attacker_side;
  if (!attackerSide) return null;
  return gainingRole === 'attacker' ? attackerSide : attackerSide === 'A' ? 'B' : 'A';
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
  await clearReleasedBattleOrders(battleId, turnNumber);
}

// Ako stranu rata vodi konfederacija, plijen ide njoj privremeno (REQ-SW-527), ne nosiocu.
async function resolveFederalBeneficiary(battleRow, carrierStateId, gainingRole) {
  const side = resolveGainingWarSide(battleRow, gainingRole);
  if (!side || carrierStateId === null) return carrierStateId;
  const [row] = await all(
    `SELECT p.state_id FROM simulation_war_participants p
     WHERE p.war_id = ? AND p.side = ? AND p.status = 'active' AND p.participant_type = 'confederation'
     ORDER BY p.id LIMIT 1;`,
    [Number(battleRow.war_id), side]
  );
  return row ? Number(row.state_id) : carrierStateId;
}

// Bitka susreta (REQ-SW-354) ne mijenja teritoriju; prekinuta (rat, mir, povlacenje) zavrsava bez pobjednika.
async function settleBattle(battleRow, { completionReason, simulation, allowTerritoryOverride = false }) {
  if (battleRow.origin === 'contact') return settleContactBattle(battleRow, { completionReason, simulation });
  const frontPosition = allowTerritoryOverride ? Number(battleRow.front_position)
    : normalizeDefeatedFront(Number(battleRow.front_position), completionReason);
  const settlement = resolveTerritorySettlement(frontPosition);
  const carrierGainingId =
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
  const gainingStateId = await resolveFederalBeneficiary(battleRow, carrierGainingId, settlement.gainingRole);

  const [supported] = settlement.amount > 0 ? await all(
    `SELECT 1 FROM simulation_uprisings u
     JOIN simulation_battle_engagements e ON e.battle_id = ? AND e.is_un_contingent = 1 AND e.side = ?
     WHERE u.simulation_id = ? AND u.war_id = ? LIMIT 1;`,
    [battleRow.id, settlement.gainingRole, battleRow.simulation_id, battleRow.war_id]
  ) : [];
  const transferredTerritory = supported ? 0 : await applyTerritoryTransfer(gainingStateId, losingStateId, settlement.amount);
  let alliedReturns = [];
  if (transferredTerritory > 0) {
    const cells = await transferMapTerritory({
      simulationId: Number(battleRow.simulation_id),
      fromStateId: Number(losingStateId),
      toStateId: Number(gainingStateId),
      preferredCells: parseJson(settlement.gainingRole === 'attacker' ? battleRow.map_target_cells : battleRow.map_backline_cells, []),
      exactKm2: transferredTerritory
    });
    alliedReturns = await returnAlliedTerritory({
      simulationId: Number(battleRow.simulation_id),
      warId: Number(battleRow.war_id),
      gainingSide: resolveGainingWarSide(battleRow, settlement.gainingRole),
      gainingStateId: Number(gainingStateId),
      cells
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
        allied_returns = ?,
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
      JSON.stringify(alliedReturns),
      simulation.turnNumber,
      simulation.currentYear,
      simulation.currentMonth,
      Number(battleRow.id)
    ]
  );

  await syncSimulationCities(Number(battleRow.simulation_id));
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
  await closeStaleAllianceCalls(warId, simulation.turnNumber);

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

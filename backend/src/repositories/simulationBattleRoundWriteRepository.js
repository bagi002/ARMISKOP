import { all, run } from '../config/database.js';

function buildRoundDestructionLog(roundResult) {
  return JSON.stringify([
    ...roundResult.defender.losses.destructionLog.map((entry) => ({ ...entry, side: 'defender' })),
    ...roundResult.attacker.losses.destructionLog.map((entry) => ({ ...entry, side: 'attacker' }))
  ]);
}

async function insertBattleRound(battleRow, roundResult, simulation) {
  const insertResult = await run(
    `
      INSERT INTO simulation_battle_rounds (
        simulation_id,
        battle_id,
        round_number,
        resolved_turn_number,
        resolved_year,
        resolved_month,
        attacker_air_points,
        attacker_ground_points,
        defender_air_points,
        defender_ground_points,
        attacker_air_spent,
        attacker_ground_spent,
        defender_air_spent,
        defender_ground_spent,
        relative_advantage,
        front_shift,
        front_position_before,
        front_position_after,
        attacker_category_totals,
        defender_category_totals,
        destruction_log,
        balance_snapshot
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      Number(battleRow.simulation_id),
      Number(battleRow.id),
      Number(battleRow.rounds_played) + 1,
      simulation.turnNumber,
      simulation.currentYear,
      simulation.currentMonth,
      roundResult.attacker.combatPoints.airPoints,
      roundResult.attacker.combatPoints.groundPoints,
      roundResult.defender.combatPoints.airPoints,
      roundResult.defender.combatPoints.groundPoints,
      roundResult.defender.losses.airPointsSpent,
      roundResult.defender.losses.groundPointsSpent,
      roundResult.attacker.losses.airPointsSpent,
      roundResult.attacker.losses.groundPointsSpent,
      roundResult.relativeAdvantage,
      roundResult.frontShift,
      roundResult.frontPositionBefore,
      roundResult.frontPositionAfter,
      JSON.stringify(roundResult.attacker.combatPoints.categoryTotals),
      JSON.stringify(roundResult.defender.combatPoints.categoryTotals),
      buildRoundDestructionLog(roundResult),
      JSON.stringify(roundResult.balance ?? {})
    ]
  );

  return Number(insertResult.lastID);
}

async function insertBattleCasualties({ battleRow, roundId, simulation, side, warSide, casualties }) {
  for (const casualty of casualties) {
    await run(
      `
        INSERT INTO simulation_battle_casualties (
          simulation_id,
          battle_id,
          round_id,
          resolved_turn_number,
          side,
          war_side,
          participant_id,
          state_id,
          state_name_snapshot,
          army_id,
          army_name_snapshot,
          group_id,
          group_name_snapshot,
          stack_id,
          weapon_name,
          category,
          lost_quantity,
          unit_health,
          unit_points,
          points_lost,
          domain,
          destruction_order,
          is_un_contingent
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `,
      [
        Number(battleRow.simulation_id),
        Number(battleRow.id),
        roundId,
        simulation.turnNumber,
        side,
        warSide,
        casualty.participantId,
        casualty.stateId,
        casualty.stateName,
        casualty.armyId,
        casualty.armyName,
        casualty.groupId,
        casualty.groupName,
        casualty.stackId,
        casualty.weaponName,
        casualty.category,
        casualty.lostQuantity,
        casualty.unitHealth,
        casualty.unitPoints,
        casualty.pointsLost,
        casualty.domain,
        casualty.destructionOrder,
        casualty.isUnContingent ? 1 : 0
      ]
    );
  }
}

async function applyStackLosses(casualties) {
  const lostQuantityByStackId = new Map();

  for (const casualty of casualties) {
    if (casualty.stackId === null) {
      continue;
    }

    lostQuantityByStackId.set(casualty.stackId, (lostQuantityByStackId.get(casualty.stackId) ?? 0) + casualty.lostQuantity);
  }

  for (const [stackId, lostQuantity] of lostQuantityByStackId) {
    const [stackRow] = await all('SELECT quantity FROM simulation_army_weapon_stacks WHERE id = ?;', [stackId]);
    const remainingQuantity = Number(stackRow?.quantity ?? 0) - lostQuantity;

    if (remainingQuantity <= 0) {
      await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stackId]);
      continue;
    }

    await run('UPDATE simulation_army_weapon_stacks SET quantity = ? WHERE id = ?;', [remainingQuantity, stackId]);
  }
}

export { applyStackLosses, insertBattleCasualties, insertBattleRound };

import { all, run } from '../config/database.js';
import { resolveBattleRound } from '../combat/battleRoundResolver.js';
import { resolveSideDestruction } from '../combat/warLifecyclePolicy.js';
import { applyStackLosses, insertBattleCasualties, insertBattleRound } from './simulationBattleRoundWriteRepository.js';
import { completeWar, settleBattle } from './simulationBattleSettlementRepository.js';
import { countActiveWeaponsForStates, listEngagedStacks } from './simulationWarSharedRepository.js';

async function listActiveBattleRows(simulationId) {
  return all(
    `
      SELECT *
      FROM simulation_battles
      WHERE simulation_id = ? AND status = 'active'
      ORDER BY id ASC;
    `,
    [simulationId]
  );
}

async function hasResolvedRound(battleId, resolvedTurnNumber) {
  const [row] = await all('SELECT id FROM simulation_battle_rounds WHERE battle_id = ? AND resolved_turn_number = ?;', [
    battleId,
    resolvedTurnNumber
  ]);

  return Boolean(row);
}

async function resolveSingleBattleRound(battleRow, simulation) {
  if (await hasResolvedRound(Number(battleRow.id), simulation.turnNumber)) {
    return null;
  }

  const engagedStacks = await listEngagedStacks(Number(battleRow.id));
  const roundResult = resolveBattleRound({
    battle: {
      targetTerritory: Number(battleRow.target_territory),
      backlineTerritory: Number(battleRow.backline_territory),
      frontPosition: Number(battleRow.front_position)
    },
    attackerStacks: engagedStacks.filter((stack) => stack.side === 'attacker'),
    defenderStacks: engagedStacks.filter((stack) => stack.side === 'defender')
  });

  const roundId = await insertBattleRound(battleRow, roundResult, simulation);
  const defenderWarSide = battleRow.attacker_side === 'A' ? 'B' : 'A';

  await insertBattleCasualties({
    battleRow,
    roundId,
    simulation,
    side: 'attacker',
    warSide: battleRow.attacker_side,
    casualties: roundResult.attacker.losses.casualties
  });
  await insertBattleCasualties({
    battleRow,
    roundId,
    simulation,
    side: 'defender',
    warSide: defenderWarSide,
    casualties: roundResult.defender.losses.casualties
  });
  await applyStackLosses([...roundResult.attacker.losses.casualties, ...roundResult.defender.losses.casualties]);

  await run(
    `
      UPDATE simulation_battles
      SET front_position = ?, rounds_played = rounds_played + 1, version = version + 1
      WHERE id = ?;
    `,
    [roundResult.frontPositionAfter, Number(battleRow.id)]
  );

  return roundResult;
}

async function listSideStateIds(warId, side) {
  const rows = await all(
    `
      SELECT DISTINCT state_id
      FROM simulation_war_participants
      WHERE war_id = ? AND side = ? AND status = 'active' AND state_id IS NOT NULL;
    `,
    [warId, side]
  );

  return rows.map((row) => Number(row.state_id));
}

async function resolveWarDestruction(warId, simulation) {
  const [sideAStateIds, sideBStateIds] = await Promise.all([listSideStateIds(warId, 'A'), listSideStateIds(warId, 'B')]);
  const [sideAWeaponCount, sideBWeaponCount] = await Promise.all([
    countActiveWeaponsForStates(sideAStateIds),
    countActiveWeaponsForStates(sideBStateIds)
  ]);
  const destruction = resolveSideDestruction({ sideAWeaponCount, sideBWeaponCount });

  if (!destruction.completionReason) {
    return null;
  }

  await completeWar(warId, {
    completionReason: destruction.completionReason,
    simulation,
    exitReason: 'side_destroyed'
  });

  return destruction;
}

async function settleCompletedRound(battleRow, roundResult, simulation) {
  if (!roundResult || !roundResult.completionReason) {
    return;
  }

  const [refreshedBattleRow] = await all('SELECT * FROM simulation_battles WHERE id = ?;', [Number(battleRow.id)]);

  if (refreshedBattleRow && refreshedBattleRow.status === 'active') {
    await settleBattle(refreshedBattleRow, { completionReason: roundResult.completionReason, simulation });
  }
}

async function resolveSimulationBattleTurn(simulationId, simulation) {
  const battleRows = await listActiveBattleRows(simulationId);
  const affectedWarIds = new Set();

  for (const battleRow of battleRows) {
    const roundResult = await resolveSingleBattleRound(battleRow, simulation);
    affectedWarIds.add(Number(battleRow.war_id));
    await settleCompletedRound(battleRow, roundResult, simulation);
  }

  for (const warId of [...affectedWarIds].sort((left, right) => left - right)) {
    const [warRow] = await all('SELECT id, status FROM simulation_wars WHERE id = ?;', [warId]);

    if (warRow && warRow.status === 'active') {
      await resolveWarDestruction(warId, simulation);
    }
  }
}

export { resolveSimulationBattleTurn, resolveSingleBattleRound };

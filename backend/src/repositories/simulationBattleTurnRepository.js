import { all, run } from '../config/database.js';
import { RoundAdjustmentError, applyRoundAdjustments } from '../combat/battleRoundAdjustmentPolicy.js';
import { resolveRoundSnapshotToken } from '../combat/battleRoundProposalPolicy.js';
import { applyStackLosses, insertBattleCasualties, insertBattleRound } from './simulationBattleRoundWriteRepository.js';
import { applyCrewLosses } from './simulationBattlePersonnelLossRepository.js';
import { settleBattle } from './simulationBattleSettlementRepository.js';
import { computeBattleRound } from './simulationBattleRoundInput.js';
import { syncSimulationCities } from './simulationCitySeedRepository.js';
import { listPendingRoundBattleRows } from './simulationBattleRoundPreviewRepository.js';
import { resolveWarDestruction } from './simulationBattleWarDestructionRepository.js';
import { resolveTerritorialDefeats } from './simulationWarTerritorialDefeatRepository.js';
import { resolveContactRoundEnd } from './contactBattles/contactBattleEndRepository.js';
import { conflictError, validationError } from '../services/warErrors.js';

async function hasResolvedRound(battleId, resolvedTurnNumber) {
  const [row] = await all('SELECT id FROM simulation_battle_rounds WHERE battle_id = ? AND resolved_turn_number = ?;', [
    battleId,
    resolvedTurnNumber
  ]);

  return Boolean(row);
}

function resolveApprovedRoundResult(computation, approval) {
  if (approval.snapshotToken !== resolveRoundSnapshotToken(computation.battle, computation.attackerStacks, computation.defenderStacks)) {
    throw conflictError(
      'Stanje bitke se promijenilo poslije pripreme predloga kruga. Učitaj predlog ponovo i odobri ga.',
      'battle_round_stale'
    );
  }

  try {
    return applyRoundAdjustments({ ...computation, approval });
  } catch (error) {
    if (error instanceof RoundAdjustmentError) {
      throw validationError(error.message, error.code);
    }

    throw error;
  }
}

// battleApprovals === null znaci automatsko prihvatanje predloga (interni i test tok);
// kada je mapa zadata, svaka obradjena bitka mora imati korisnicko odobrenje.
function resolveRoundResult(battleRow, computation, battleApprovals) {
  if (!battleApprovals) {
    return computation.roundResult;
  }

  const approval = battleApprovals.get(Number(battleRow.id));

  if (!approval) {
    throw conflictError(
      `Obračun bitke "${battleRow.name}" za ovaj potez nije odobren.`,
      'battle_round_approval_missing'
    );
  }

  return resolveApprovedRoundResult(computation, approval);
}

async function resolveSingleBattleRound(battleRow, simulation, battleApprovals = null) {
  if (await hasResolvedRound(Number(battleRow.id), simulation.turnNumber)) {
    return null;
  }

  const computation = await computeBattleRound(battleRow);
  const roundResult = resolveRoundResult(battleRow, computation, battleApprovals);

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
  const roundCasualties = [...roundResult.attacker.losses.casualties, ...roundResult.defender.losses.casualties];
  await applyStackLosses(roundCasualties);
  await applyCrewLosses(Number(battleRow.simulation_id), roundCasualties);

  const { carryOut } = roundResult.balance;

  await run(
    `
      UPDATE simulation_battles
      SET
        front_position = ?,
        attacker_air_carry = ?,
        attacker_ground_carry = ?,
        defender_air_carry = ?,
        defender_ground_carry = ?,
        rounds_played = rounds_played + 1,
        version = version + 1
      WHERE id = ?;
    `,
    [
      roundResult.frontPositionAfter,
      carryOut.attacker.air,
      carryOut.attacker.ground,
      carryOut.defender.air,
      carryOut.defender.ground,
      Number(battleRow.id)
    ]
  );

  return roundResult;
}

async function settleCompletedRound(battleRow, roundResult, simulation) {
  if (!roundResult || !roundResult.completionReason) {
    return;
  }

  const [refreshedBattleRow] = await all('SELECT * FROM simulation_battles WHERE id = ?;', [Number(battleRow.id)]);

  if (refreshedBattleRow && refreshedBattleRow.status === 'active') {
    await settleBattle(refreshedBattleRow, { completionReason: roundResult.completionReason, simulation,
      allowTerritoryOverride: Boolean(roundResult.balance.frontManuallyAdjusted) });
  }
}

async function resolveSimulationBattleTurn(simulationId, simulation, { battleApprovals = null } = {}) {
  const battleRows = await listPendingRoundBattleRows(simulationId, simulation.turnNumber);
  const affectedWarIds = new Set();
  const pendingBattleIds = new Set(battleRows.map((battleRow) => Number(battleRow.id)));

  for (const approvedBattleId of battleApprovals?.keys() ?? []) {
    if (!pendingBattleIds.has(approvedBattleId)) {
      throw conflictError('Odobren je obračun bitke koja se ne obrađuje u ovom potezu.', 'battle_round_approval_unknown');
    }
  }

  for (const battleRow of battleRows) {
    const roundResult = await resolveSingleBattleRound(battleRow, simulation, battleApprovals);
    affectedWarIds.add(Number(battleRow.war_id));
    // Bitka susreta (REQ-SW-354): kraj po pragovima snage, porazeni se prinudno povlace.
    if (battleRow.origin === 'contact') {
      if (roundResult) await resolveContactRoundEnd(Number(battleRow.id), simulation);
    } else {
      await settleCompletedRound(battleRow, roundResult, simulation);
    }
  }

  for (const warId of [...affectedWarIds].sort((left, right) => left - right)) {
    const [warRow] = await all('SELECT id, status FROM simulation_wars WHERE id = ?;', [warId]);

    if (warRow && warRow.status === 'active') {
      await resolveWarDestruction(warId, simulation);
    }
  }
  if (battleRows.length > 0) await syncSimulationCities(simulationId);
  await resolveTerritorialDefeats(simulationId, simulation);
}

export { resolveSimulationBattleTurn, resolveSingleBattleRound };

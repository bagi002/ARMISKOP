import { all } from '../../config/database.js';
import { resolveAutomaticReturnReason } from '../../../../shared/diplomacy/index.js';
import { closeDeployment, findDeployment, listActiveDeployments } from '../../repositories/alliedDeployment/alliedDeploymentRepository.js';
import { deleteDestroyedUnit, moveUnitHome, removeEmptyDeploymentArmies } from '../../repositories/alliedDeployment/deploymentArmyRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { applyBattleWithdrawal } from '../../repositories/simulationBattleWithdrawalRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadDeploymentContext } from './deploymentContext.js';

// Povratak poslatih jedinica (REQ-SW-939, REQ-SW-940). Jedinica u bici prvo izlazi iz nje postojecim povlacenjem
// (angazovanje se oslobadja, a strana bez jedinica gubi bitku), pa se sa prezivjelima vraca kuci.
async function releaseFromBattles(simulationId, groupId) {
  const engagements = await all(
    `SELECT e.battle_id, e.side, b.war_id FROM simulation_battle_engagements e
     INNER JOIN simulation_battles b ON b.id = e.battle_id AND b.status = 'active'
     WHERE e.simulation_id = ? AND e.group_id = ? AND e.status = 'active';`,
    [simulationId, groupId]
  );
  for (const row of engagements) {
    await applyBattleWithdrawal(simulationId, Number(row.war_id), Number(row.battle_id),
      { side: row.side, groupIds: [groupId], expectedVersion: null }, { assignRetreat: false });
  }
}

const isDestroyed = (deployment) => deployment.armyId === null || (deployment.personnel <= 0 && deployment.weaponCount <= 0);

async function endDeployment(simulationId, deployment, reason) {
  return withTransaction(async () => {
    if (deployment.armyId !== null) await releaseFromBattles(simulationId, deployment.groupId);
    const turn = await findSimulationTurnNumber(simulationId);
    const lost = isDestroyed(deployment);
    const homeArmyId = lost ? null : await moveUnitHome(simulationId, deployment);
    await closeDeployment(deployment, { status: lost ? 'lost' : 'returned', reason: lost ? 'destroyed' : reason, turn });
    if (lost && deployment.armyId !== null) await deleteDestroyedUnit(deployment.groupId);
    await removeEmptyDeploymentArmies(simulationId);
    return { ...(await findDeployment(simulationId, deployment.id)), homeArmyId };
  });
}

// Automatski povratak: prestanak saveza, medjusobni rat, nestanak posiljaoca ili primaoca; unistene jedinice se
// zatvaraju u evidenciji. Greska jedne jedinice ne zadrzava ostale ni potez.
async function returnInvalidDeployments(simulationId) {
  const active = await listActiveDeployments(simulationId);
  if (!active.length) return [];
  const context = await loadDeploymentContext(simulationId);
  const ended = [];
  for (const deployment of active) {
    const { senderStateId, recipientStateId } = deployment;
    const reason = isDestroyed(deployment) ? 'destroyed' : resolveAutomaticReturnReason({
      isSenderAvailable: Boolean(context.states.get(senderStateId)?.isAvailable),
      isRecipientAvailable: Boolean(context.states.get(recipientStateId)?.isAvailable) && !context.exileStateIds.has(recipientStateId),
      isAtWar: context.isAtWar(senderStateId, recipientStateId),
      isAllied: context.isAllied(senderStateId, recipientStateId)
    });
    if (!reason) continue;
    try {
      ended.push(await endDeployment(simulationId, deployment, reason));
    } catch (error) {
      console.error(`Poslata jedinica ${deployment.unitName} nije vracena:`, error);
    }
  }
  return ended;
}

// Za korake poteza i odluke igraca: greska provjere ne obara radnju koja ju je pokrenula.
async function returnInvalidDeploymentsSafely(simulationId) {
  try {
    return await returnInvalidDeployments(simulationId);
  } catch (error) {
    console.error('Provjera jedinica poslatih saveznicima nije uspjela:', error);
    return [];
  }
}

export { endDeployment, returnInvalidDeployments, returnInvalidDeploymentsSafely };

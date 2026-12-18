import { all } from '../../config/database.js';
import { DEPLOYMENT_RETURN_REASONS, resolveDeploymentUnitBlocker } from '../../../../shared/diplomacy/index.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import {
  findDeployment, insertDeployment, listSenderDeployments
} from '../../repositories/alliedDeployment/alliedDeploymentRepository.js';
import { ensureDeploymentArmy, moveUnitToArmy } from '../../repositories/alliedDeployment/deploymentArmyRepository.js';
import { ensureWeaponsAllowedByConfederation } from '../../repositories/confederation/memberWeaponLimitRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { listArmyGroupRows } from '../../repositories/simulationArmyStructureShared.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { buildVisibleMapUnits } from '../movement/mapUnitsService.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { loadDeploymentContext } from './deploymentContext.js';
import { endDeployment } from './deploymentReturnService.js';

// Slanje jedinice savezniku i povratak na zahtjev (REQ-SW-936, REQ-SW-939). Slanje ne upisuje ucesnika rata,
// dogadjaj odnosa ni poziv saveznika: posiljalac ostaje van rata.
function readIds(simulationIdValue, stateIdValue) {
  return [parsePositiveInteger(simulationIdValue, 'ID simulacije'), parsePositiveInteger(stateIdValue, 'ID drzave')];
}

async function loadSendableUnit(simulationId, senderId, groupId) {
  const [row] = await all(
    `SELECT g.*, a.state_id, a.is_allied_deployment,
       EXISTS (SELECT 1 FROM simulation_battle_engagements e WHERE e.group_id = g.id AND e.status = 'active') AS is_engaged
     FROM simulation_army_groups g INNER JOIN simulation_armies a ON a.id = g.army_id
     WHERE g.simulation_id = ? AND g.id = ?;`,
    [simulationId, groupId]
  );
  if (!row) throw notFoundError('Jedinica nije pronadjena.', 'group_missing');
  const isDeployed = Number(row.is_allied_deployment) === 1;
  if (!isDeployed && Number(row.state_id) !== senderId) throw validationError('Jedinica ne pripada ovoj drzavi.', 'group_wrong_state');
  const zone = resolveGroupZone(resolveGroupZones(await listArmyGroupRows(simulationId, Number(row.army_id))), groupId);
  const blocker = resolveDeploymentUnitBlocker({
    isDeployed, type: row.group_type, isDefault: Number(row.is_default) === 1,
    isActive: zone.zone === ARMY_ZONE.ACTIVE && !zone.phase, isGuerrilla: Number(row.is_guerrilla) === 1,
    personnel: row.personnel, isEngaged: Number(row.is_engaged) === 1
  });
  if (blocker) throw conflictError(blocker, 'unit_not_sendable');
  return row;
}

async function sendUnitToAlly(simulationIdValue, stateIdValue, payload = {}) {
  const [simulationId, senderId] = readIds(simulationIdValue, stateIdValue);
  const groupId = parsePositiveInteger(payload?.groupId, 'Jedinica');
  const recipientId = parsePositiveInteger(payload?.recipientStateId, 'Saveznik');
  return runExclusive(async () => {
    const context = await loadDeploymentContext(simulationId);
    const recipientBlocker = context.recipientBlocker(senderId, recipientId);
    if (recipientBlocker) throw conflictError(recipientBlocker, 'recipient_not_allowed');
    const unit = await loadSendableUnit(simulationId, senderId, groupId);
    const weapons = await all('SELECT category, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE group_id = ? GROUP BY category;', [groupId]);
    await ensureWeaponsAllowedByConfederation(simulationId, recipientId, Object.fromEntries(weapons.map((row) => [row.category, Number(row.quantity)])));
    const startTurn = await findSimulationTurnNumber(simulationId);
    const deploymentId = await withTransaction(async () => {
      const toArmyId = await ensureDeploymentArmy(simulationId, context.states.get(recipientId));
      await moveUnitToArmy(simulationId, { groupId, fromArmyId: Number(unit.army_id), toArmyId });
      return insertDeployment(simulationId, {
        senderStateId: senderId, recipientStateId: recipientId, sourceArmyId: Number(unit.army_id),
        sourceParentGroupId: unit.parent_group_id === null ? null : Number(unit.parent_group_id), groupId, unitName: unit.name, startTurn
      });
    });
    const units = await buildVisibleMapUnits(simulationId);
    return { deployment: await findDeployment(simulationId, deploymentId), units };
  });
}

async function returnUnitFromAlly(simulationIdValue, stateIdValue, deploymentIdValue) {
  const [simulationId, senderId] = readIds(simulationIdValue, stateIdValue);
  const deploymentId = parsePositiveInteger(deploymentIdValue, 'Poslata jedinica');
  return runExclusive(async () => {
    const deployment = await findDeployment(simulationId, deploymentId);
    if (!deployment || deployment.senderStateId !== senderId) throw notFoundError('Poslata jedinica nije pronadjena.', 'deployment_missing');
    if (deployment.status !== 'active') throw conflictError('Ova jedinica je vec vracena ili unistena.', 'deployment_closed');
    const ended = await endDeployment(simulationId, deployment, 'manual');
    return { deployment: ended, units: await buildVisibleMapUnits(simulationId) };
  });
}

// Pregled za posiljaoca: saveznici (sa razlogom kada ne mogu primiti jedinicu), poslate i skoro zavrsene jedinice.
async function getAlliedDeployments(simulationIdValue, stateIdValue) {
  const [simulationId, senderId] = readIds(simulationIdValue, stateIdValue);
  const context = await loadDeploymentContext(simulationId);
  const allies = [...context.states.values()].filter((state) => state.isAvailable && context.isAllied(senderId, state.id))
    .map(({ id, name, color }) => ({ id, name, color, blockedReason: context.recipientBlocker(senderId, id) }));
  const { active, ended } = await listSenderDeployments(simulationId, senderId);
  return { allies, active, ended: ended.map((entry) => ({ ...entry, endReasonLabel: DEPLOYMENT_RETURN_REASONS[entry.endReason] ?? null })) };
}

export { getAlliedDeployments, returnUnitFromAlly, sendUnitToAlly };

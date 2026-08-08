import { ensureArmyGroupInSimulation, findArmyRow } from './simulationArmyStructureShared.js';

async function ensureTargetArmyForTransfer(simulationId, sourceArmyId, targetArmyId) {
  if (Number(targetArmyId) === Number(sourceArmyId)) {
    throw new Error('Ciljna vojska mora biti razlicita od izvorne vojske.');
  }

  const targetArmyRow = await findArmyRow(simulationId, targetArmyId);

  if (!targetArmyRow) {
    throw new Error('Ciljna vojska nije pronadjena u ovoj simulaciji.');
  }

  return targetArmyRow;
}

async function ensureTargetHoldingGroupForTransfer(simulationId, targetArmyId, targetParentGroupId) {
  if (targetParentGroupId === null) {
    return null;
  }

  const targetParentGroupRow = await ensureArmyGroupInSimulation(simulationId, targetArmyId, targetParentGroupId);

  if (targetParentGroupRow.group_type !== 'holding') {
    throw new Error('Nadredjena grupa u ciljnoj vojsci mora biti tipa holding.');
  }

  return targetParentGroupRow;
}

export { ensureTargetArmyForTransfer, ensureTargetHoldingGroupForTransfer };

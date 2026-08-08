import { normalizeHoldingDistributionPayload, parseOptionalPositiveInteger, parsePositiveInteger } from './simulationArmyStructureValidation.js';

function normalizeCrossArmyWeaponTransferPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za prebacivanje naoruzanja u drugu vojsku su neispravni.');
  }

  return {
    targetArmyId: parsePositiveInteger(payload.targetArmyId, 'Ciljna vojska'),
    targetGroupId: parsePositiveInteger(payload.targetGroupId, 'Ciljna grupa'),
    quantity: parsePositiveInteger(payload.quantity, 'Kolicina za prebacivanje'),
    holdingDistribution: normalizeHoldingDistributionPayload(payload.holdingDistribution, 'Rucna raspodela za holding')
  };
}

function normalizeCrossArmyGroupTransferPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za prebacivanje grupe u drugu vojsku su neispravni.');
  }

  return {
    targetArmyId: parsePositiveInteger(payload.targetArmyId, 'Ciljna vojska'),
    targetParentGroupId: parseOptionalPositiveInteger(payload.targetParentGroupId, 'ID nadredjene grupe u ciljnoj vojsci')
  };
}

export { normalizeCrossArmyGroupTransferPayload, normalizeCrossArmyWeaponTransferPayload };

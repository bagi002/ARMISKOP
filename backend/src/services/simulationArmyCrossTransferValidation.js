import { normalizeHoldingDistributionPayload, parseOptionalPositiveInteger, parsePositiveInteger } from './simulationArmyStructureValidation.js';

function normalizeCrossArmyWeaponTransferPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za prebacivanje naoružanja u drugu vojsku su neispravni.');
  }

  return {
    targetArmyId: parsePositiveInteger(payload.targetArmyId, 'Ciljna vojska'),
    targetGroupId: parsePositiveInteger(payload.targetGroupId, 'Ciljna grupa'),
    quantity: parsePositiveInteger(payload.quantity, 'Količina za prebacivanje'),
    holdingDistribution: normalizeHoldingDistributionPayload(payload.holdingDistribution, 'Ručna raspodjela za holding')
  };
}

function normalizeCrossArmyWeaponBatchTransferPayload(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.transfers) || payload.transfers.length === 0) {
    throw new Error('Batch plan za prebacivanje naoružanja mora sadržati bar jedan stack.');
  }

  const seenStackIds = new Set();
  const transfers = payload.transfers.map((transfer, index) => {
    if (!transfer || typeof transfer !== 'object') {
      throw new Error(`Stavka batch transfera #${index + 1} nije ispravna.`);
    }

    const stackId = parsePositiveInteger(transfer.stackId, `ID stack-a #${index + 1}`);

    if (seenStackIds.has(stackId)) {
      throw new Error('Batch plan ne smije sadržati isti stack više puta.');
    }

    seenStackIds.add(stackId);

    return {
      stackId,
      quantity: parsePositiveInteger(transfer.quantity, `Količina stack-a #${index + 1}`)
    };
  });

  return {
    targetArmyId: parsePositiveInteger(payload.targetArmyId, 'Ciljna vojska'),
    targetGroupId: parsePositiveInteger(payload.targetGroupId, 'Ciljna grupa'),
    transfers,
    holdingDistribution: normalizeHoldingDistributionPayload(payload.holdingDistribution, 'Ručna raspodjela za holding')
  };
}

function normalizeCrossArmyGroupTransferPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za prebacivanje grupe u drugu vojsku su neispravni.');
  }

  return {
    targetArmyId: parsePositiveInteger(payload.targetArmyId, 'Ciljna vojska'),
    targetParentGroupId: parseOptionalPositiveInteger(payload.targetParentGroupId, 'ID nadređene grupe u ciljnoj vojsci')
  };
}

export {
  normalizeCrossArmyGroupTransferPayload,
  normalizeCrossArmyWeaponBatchTransferPayload,
  normalizeCrossArmyWeaponTransferPayload
};

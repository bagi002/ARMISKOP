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

function normalizeCrossArmyWeaponBatchTransferPayload(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.transfers) || payload.transfers.length === 0) {
    throw new Error('Batch plan za prebacivanje naoruzanja mora sadrzati bar jedan stack.');
  }

  const seenStackIds = new Set();
  const transfers = payload.transfers.map((transfer, index) => {
    if (!transfer || typeof transfer !== 'object') {
      throw new Error(`Stavka batch transfera #${index + 1} nije ispravna.`);
    }

    const stackId = parsePositiveInteger(transfer.stackId, `ID stack-a #${index + 1}`);

    if (seenStackIds.has(stackId)) {
      throw new Error('Batch plan ne sme sadrzati isti stack vise puta.');
    }

    seenStackIds.add(stackId);

    return {
      stackId,
      quantity: parsePositiveInteger(transfer.quantity, `Kolicina stack-a #${index + 1}`)
    };
  });

  return {
    targetArmyId: parsePositiveInteger(payload.targetArmyId, 'Ciljna vojska'),
    targetGroupId: parsePositiveInteger(payload.targetGroupId, 'Ciljna grupa'),
    transfers,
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

export {
  normalizeCrossArmyGroupTransferPayload,
  normalizeCrossArmyWeaponBatchTransferPayload,
  normalizeCrossArmyWeaponTransferPayload
};

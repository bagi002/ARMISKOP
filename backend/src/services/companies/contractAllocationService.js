import { findRequiredUnitTargetsForHolding } from '../../repositories/simulationArmyStructureDistributionRepository.js';
import { findContract, setContractAllocation } from '../../repositories/simulationProcurementContractRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { findArmyDefaultGroupId } from '../../repositories/simulationArmyStructureShared.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { loadIndustryContext } from './companyContextService.js';
import { deliverContractBatch } from './contractDeliveryService.js';
import { validateArmyTarget } from './procurementService.js';

// Raspored potpisanog ugovora u jedinice (REQ-SW-205): bira se tek posle potpisa,
// pre prve predaje; dospele serije sa stanja predaju se odmah po rasporedu.
function parseHoldingDistribution(value) {
  if (value === undefined || value === null) return null;
  if (!Array.isArray(value)) throw validationError('Raspodjela mora biti lista jedinica.', 'invalid_distribution');
  const items = value.map((item) => ({ groupId: Number(item?.groupId), quantity: Number(item?.quantity) }))
    .filter((item) => item.quantity !== 0);
  if (items.some((item) => !Number.isInteger(item.groupId) || item.groupId <= 0 || !Number.isInteger(item.quantity) || item.quantity < 0)) {
    throw validationError('Raspodjela sadrži neispravnu jedinicu ili količinu.', 'invalid_distribution');
  }
  return items.length > 0 ? items : null;
}

async function ensureDistributionMatches(simulationId, contract, groupId, distribution) {
  if (!distribution) return;
  const total = distribution.reduce((sum, item) => sum + item.quantity, 0);
  if (total !== contract.quantity) {
    throw validationError(`Raspodjela mora obuhvatiti tačno ${contract.quantity} kom.`, 'invalid_distribution');
  }
  const units = await findRequiredUnitTargetsForHolding(simulationId, contract.armyId, groupId);
  if (!distribution.every((item) => units.includes(item.groupId))) {
    throw validationError('Raspodjela smije uključiti samo jedinice izabranog holdinga.', 'invalid_distribution');
  }
}

// Naruceno naoruzanje ide iskljucivo u Rezervu; iz nje se prebacuje u jedinice (#366).
async function ensureReserveOnly(simulationId, armyId, groupId, distribution) {
  const reserveId = await findArmyDefaultGroupId(simulationId, armyId);
  if (distribution || Number(groupId) !== Number(reserveId)) {
    throw conflictError('Naručeno naoružanje ide isključivo u Rezervu; iz Rezerve ga prebaci u jedinicu.', 'reserve_only');
  }
}

async function loadAllocatableContract(simulationId, contractIdValue) {
  const contract = await findContract(simulationId, parsePositiveInteger(contractIdValue, 'ID ugovora'));
  if (!contract) throw notFoundError('Ugovor nije pronađen.', 'contract_not_found');
  if (!['active', 'paused_delivery'].includes(contract.status)) throw conflictError('Ugovor je završen ili otkazan.', 'contract_closed');
  if (!contract.armyId) throw conflictError('Ugovor nema vojsku primaoca.', 'army_required');
  if (!contract.allocationPending || contract.batches.some((batch) => batch.status === 'delivered')) {
    throw conflictError('Raspored je već određen ili je isporuka počela.', 'allocation_closed');
  }
  return contract;
}

async function allocateContract(simulationIdValue, contractIdValue, payload = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const contract = await loadAllocatableContract(simulationId, contractIdValue);
  const groupId = parsePositiveInteger(payload.groupId, 'Jedinica');
  const holdingDistribution = parseHoldingDistribution(payload.holdingDistribution);
  await validateArmyTarget(simulationId, { armyId: contract.armyId, stateId: contract.stateId, groupId, holdingDistribution });
  await ensureReserveOnly(simulationId, contract.armyId, groupId, holdingDistribution);
  await ensureDistributionMatches(simulationId, contract, groupId, holdingDistribution);

  const context = await loadIndustryContext(simulationId);
  const product = context.productViews.find((entry) => entry.id === contract.productId);
  await withTransaction(async () => {
    await setContractAllocation(contract.id, { groupId, holdingDistribution });
    const allocated = await findContract(simulationId, contract.id);
    const due = allocated.batches.filter((batch) => batch.status === 'ready' && batch.readyQuantity >= batch.quantity && batch.dueTurn <= context.timeline.turn);
    for (const batch of due) {
      await deliverContractBatch({ simulationId, contract: allocated, batch, product, timeline: context.timeline });
    }
  });
  return findContract(simulationId, contract.id);
}

export { allocateContract, ensureReserveOnly, ensureDistributionMatches, parseHoldingDistribution };

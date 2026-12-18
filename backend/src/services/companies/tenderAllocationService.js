import { findTender, setTenderAllocation } from '../../repositories/simulationTenderRepository.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { allocateContract, ensureDistributionMatches, ensureReserveOnly, parseHoldingDistribution } from './contractAllocationService.js';
import { validateArmyTarget } from './procurementService.js';

// Raspored tendera odmah po izboru ponude (REQ-SW-295): dodeljen tender je ugovor drzave.
// Sa ugovorom vazi raspored ugovora; dok pobednik razvija model, raspored se pamti na tenderu
// i ugovor nastaje vec rasporedjen.
async function allocateTender(simulationIdValue, tenderIdValue, payload = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const tender = await findTender(simulationId, parsePositiveInteger(tenderIdValue, 'ID tendera'));
  if (!tender) throw notFoundError('Tender nije pronadjen.', 'tender_not_found');
  if (tender.contractId) {
    await allocateContract(simulationId, tender.contractId, payload);
    return findTender(simulationId, tender.id);
  }
  if (tender.status !== 'development') throw conflictError('Tender jos nije dodeljen ili je zatvoren.', 'tender_not_awarded');

  const groupId = parsePositiveInteger(payload.groupId, 'Jedinica');
  const holdingDistribution = parseHoldingDistribution(payload.holdingDistribution);
  await validateArmyTarget(simulationId, { armyId: tender.armyId, stateId: tender.stateId, groupId, holdingDistribution });
  await ensureReserveOnly(simulationId, tender.armyId, groupId, holdingDistribution);
  await ensureDistributionMatches(simulationId, { quantity: tender.quantity, armyId: tender.armyId }, groupId, holdingDistribution);
  await setTenderAllocation(tender.id, { groupId, holdingDistribution });
  return findTender(simulationId, tender.id);
}

export { allocateTender };

import { resolveGovernmentCostFactors } from '../../../shared/government/index.js';
import { resolveUniversityControl } from '../../../shared/confederation/universityControlPolicy.js';
import { findConfederationOfState } from '../repositories/confederationMembershipRepository.js';
import { findMemberRules } from '../repositories/confederation/confederationRulesRepository.js';
import { loadUniversityGuidance } from './education/educationTargetService.js';
import { findStateBudget } from '../repositories/simulationCityRepository.js';
import { loadStateGovernmentBonuses } from '../repositories/simulationGovernmentBonusRepository.js';
import { loadPotBalances } from '../repositories/simulationStateBudgetPotRepository.js';
import { conflictError } from './warErrors.js';

const CONFEDERATION_PAYER = 'confederation';

// Ulaganje u grad clanice moze platiti konfederacija iz svojih kasa (REQ-SW-461); podrazumevano placa vlasnik grada.
async function resolveInvestmentPayer(simulationId, city, payload) {
  if (payload?.payer !== CONFEDERATION_PAYER) return city.stateId;
  const confederation = await findConfederationOfState(simulationId, city.stateId);
  if (!confederation) {
    throw conflictError(`${city.stateName ?? 'Drzava'} nije clanica konfederacije, pa ulaganje placa sama.`, 'payer_not_confederation');
  }
  return confederation.id;
}

// Podaci za izbor platioca na stranici grada; null kada vlasnik grada nije clanica konfederacije.
async function loadConfederationPayer(simulationId, stateId) {
  const confederation = await findConfederationOfState(simulationId, stateId);
  if (!confederation) return null;
  return {
    ...confederation,
    budget: await findStateBudget(confederation.id),
    budgetPots: await loadPotBalances(confederation.id),
    governmentCostFactors: resolveGovernmentCostFactors(await loadStateGovernmentBonuses(confederation.id)),
    // Ko usmjerava univerzitete grada clanice (REQ-SW-813).
    universityControl: resolveUniversityControl(await findMemberRules(simulationId, stateId)),
    // Smjernice KF za editor usmjerenja pod "guided" (REQ-SW-814).
    universityGuidance: await loadUniversityGuidance(simulationId, stateId)
  };
}

export { CONFEDERATION_PAYER, loadConfederationPayer, resolveInvestmentPayer };

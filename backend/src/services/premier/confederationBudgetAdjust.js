import {
  CONFEDERATION_FUNDING, resolveConfederationFunding, resolveFundingScales, resolveUptakeWill
} from '../../../../shared/confederation/index.js';
import { findActiveBudgetRequest } from '../../repositories/confederation/budgetRequestRepository.js';
import { findMemberRules, listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadRelationLookup } from '../../repositories/diplomacy/relationRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';

// Preporuka KF koja jos vazi i koliko vlada republike zeli da je prati (REQ-SW-1498); null kad je nema ili kad
// drzava vise nije u toj KF.
async function loadConfederationRequest(world, stateId) {
  const request = await findActiveBudgetRequest(world.simulationId, stateId, await findSimulationTurnNumber(world.simulationId));
  if (!request) return null;
  const membership = await findMemberRules(world.simulationId, stateId);
  const confederationId = Number(request.payload.confederationId);
  if (membership?.confederationStateId !== confederationId) return null;
  const relationOf = await loadRelationLookup(world.simulationId);
  return {
    id: request.id,
    payload: request.payload,
    will: resolveUptakeWill({ stance: membership, relation: relationOf(stateId, confederationId) }),
    atWar: Boolean(world.enemies?.size)
  };
}

// Konfederacija troši prema stvarnom doprinosu članica (REQ-SW-855): što manje daju, savezna civilna ulaganja manje
// vrijede, jer ih preuzimaju republike. Republika dobija važeću preporuku KF i svoju volju da je prati (REQ-SW-1498).
async function loadConfederationTerms(world, context, turnIncomes) {
  const stateId = Number(world.stateId);
  if ((context.confederationMembers.get(stateId) ?? []).length) {
    const members = await listConfederationRules(world.simulationId, stateId);
    const funding = resolveConfederationFunding(members.map((member) => ({
      stateId: member.stateId,
      grossIncome: turnIncomes?.incomes?.get(member.stateId)?.grossIncome ?? 0,
      contributionPercent: member.contributionPercent
    })));
    if (!funding || funding.delegated < CONFEDERATION_FUNDING.minDelegated) return { isConfederation: true };
    const scales = resolveFundingScales(funding.delegated);
    return { isConfederation: true, confederationFunding: { ...funding, scales }, shift: scales.desire };
  }
  const confederationRequest = await loadConfederationRequest(world, stateId);
  return confederationRequest ? { confederationRequest } : {};
}

export { loadConfederationTerms };

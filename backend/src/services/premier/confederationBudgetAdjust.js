import {
  applyConfederationFunding, resolveConfederationFunding, resolveUptakeWill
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

// Prilagodjavanje ulaza budzeta premijera konfederaciji (Issue #337): KF trosi prema stvarnom doprinosu clanica
// (REQ-SW-855), a AI vlada republike dobija vazecu preporuku KF i svoju volju da je prati (REQ-SW-856, REQ-SW-1498).
async function adjustConfederationBudgetInput(world, input, context, turnIncomes) {
  const stateId = Number(world.stateId);
  if ((context.confederationMembers.get(stateId) ?? []).length) {
    const members = await listConfederationRules(world.simulationId, stateId);
    const funding = resolveConfederationFunding(members.map((member) => ({
      stateId: member.stateId,
      grossIncome: turnIncomes?.incomes?.get(member.stateId)?.grossIncome ?? 0,
      contributionPercent: member.contributionPercent
    })));
    return { ...applyConfederationFunding(input, funding), isConfederation: true };
  }
  // Vlada u egzilu (bez situacije) ima svoja pravila budzeta (REQ-SW-703).
  if (!input.situation) return input;
  const confederationRequest = await loadConfederationRequest(world, stateId);
  return confederationRequest ? { ...input, confederationRequest } : input;
}

export { adjustConfederationBudgetInput };

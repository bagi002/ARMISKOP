import {
  applyConfederationFunding, applyMemberBudgetRequest, resolveConfederationFunding
} from '../../../../shared/confederation/index.js';
import { findActiveBudgetRequest } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';

// Prilagodjavanje ulaza budzeta premijera konfederaciji (Issue #337):
// KF trosi prema stvarnom doprinosu clanica (REQ-SW-855), a AI premijer republike koja ima vazecu
// budzetsku preporuku KF pomjera svoje tezine ka preporucenim kasama (REQ-SW-856, REQ-SW-857, REQ-SW-879).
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
  const turnNumber = await findSimulationTurnNumber(world.simulationId);
  const request = await findActiveBudgetRequest(world.simulationId, stateId, turnNumber);
  if (!request) return input;
  return { ...input, situation: applyMemberBudgetRequest(input.situation, request.payload, turnNumber) };
}

export { adjustConfederationBudgetInput };

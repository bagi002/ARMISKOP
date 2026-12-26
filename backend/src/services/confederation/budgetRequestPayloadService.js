import { buildBudgetRequest, recommendEducation, resolveRecommendationAnchor } from '../../../../shared/confederation/index.js';
import { PREMIER_POST, normalizePremierParams } from '../../../../shared/government/index.js';
import { findLatestMemberBudgetRequest } from '../../repositories/confederation/budgetRequestRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { loadBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';

// Sadrzaj budzetske preporuke KF republici (REQ-SW-856, REQ-SW-873..876, REQ-SW-879, Issue #345/#351): kase,
// smanjenje ulaganja KF, preporucena raspodjela, preporuka za obrazovanje, raspodjela pri slanju i potez provjere.

async function loadBudgetCycleTurns(stateId) {
  const option = await loadMandateOptionState(stateId, 'premier.budget', PREMIER_POST);
  return normalizePremierParams('premier.budget', option.params).cycleTurns;
}

// (memberId, confederationId) -> { universityCount, kfPaidUniversities }
async function loadUniversityStats(simulationId) {
  const universities = await listSimulationUniversities(simulationId);
  return (memberId, confederationId) => {
    const own = universities.filter((university) => Number(university.stateId) === Number(memberId));
    return {
      universityCount: own.length,
      kfPaidUniversities: own.filter((university) => Number(university.upkeepStateId) === Number(confederationId)).length
    };
  };
}

function resolveMemberEducation(member, confederationId, universityStats) {
  return recommendEducation({ universityControl: member.universityControl, ...universityStats(member.stateId, confederationId) });
}

// Osnova preporuke (REQ-SW-1498): dok republika prati preporuku iste KF, nova polazi od iste osnove, ne od vec povecanih procenata.
async function loadRecommendationAnchor(simulationId, memberId, confederationId, currentShares) {
  const previous = (await findLatestMemberBudgetRequest(simulationId, memberId))?.payload;
  return Number(previous?.confederationId) === Number(confederationId) ? resolveRecommendationAnchor(previous, currentShares) : currentShares;
}

// Payload ili null (republika daje skoro sve). pots = null znaci preporucene kase; funding = doprinos clanica KF.
async function buildMemberBudgetRequest(simulationId, {
  confederationId, confederationName, member, turnNumber, cycleTurns, pots = null, manual = false,
  universityStats, funding = null, targetShares = null, note = ''
}) {
  const baselineShares = await loadBudgetShares(member.stateId);
  const anchorShares = await loadRecommendationAnchor(simulationId, member.stateId, confederationId, baselineShares);
  const payload = buildBudgetRequest({
    confederationId, confederationName, memberId: member.stateId, memberName: member.name,
    contributionPercent: member.contributionPercent, turnNumber, cycleTurns, pots,
    education: resolveMemberEducation(member, confederationId, universityStats), funding,
    currentShares: baselineShares, anchorShares, targetShares, note
  });
  if (!payload) return null;
  return {
    ...payload,
    manual: Boolean(manual),
    // Ocjena ispunjenja poslije jednog budzetskog ciklusa republike (REQ-SW-876): od osnove ka preporuci.
    baselineShares,
    anchorShares,
    checkTurn: Number(turnNumber) + await loadBudgetCycleTurns(member.stateId)
  };
}

export { buildMemberBudgetRequest, loadBudgetCycleTurns, loadUniversityStats, resolveMemberEducation };

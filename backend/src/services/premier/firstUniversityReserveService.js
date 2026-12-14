import {
  PREMIER_POST, findDirectiveOption, normalizePremierParams, resolveFirstUniversityReserve
} from '../../../../shared/government/index.js';
import { STATE_BUDGET } from '../../../../shared/economy/index.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { loadConfederationMembers } from '../../repositories/confederationMembershipRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { buildMinistryInput, loadMinistryContext } from '../government/ministryPlannerInput.js';

// Rezerva za prvi univerzitet na prikazu budzeta (REQ-SW-758).
async function hasUniversity(simulationId, stateId) {
  const covered = new Set([stateId, ...((await loadConfederationMembers(simulationId)).get(stateId) ?? [])].map(Number));
  return (await listSimulationUniversities(simulationId)).some((university) => covered.has(Number(university.stateId)));
}

function resolveMissingInflowReason(reserve, category, expectedIncome) {
  if (reserve.missing <= 0) return null;
  if (reserve.blockedReason) return `Uplata nema prednost: ${reserve.blockedReason}.`;
  const inflow = (Math.max(0, Number(expectedIncome) || 0) * category.share) / 100;
  if (inflow > category.mandatory) return null;
  return inflow > 0 ? 'Uplata izostaje: priliv kase ide na obaveze.' : 'Uplata izostaje: kasa nema priliva.';
}

// budgets iz presentStateBudgets; kasi Obrazovanje dodaje universityReserve dok drzava stedi za prvi univerzitet.
async function withFirstUniversityReserve(simulationIdValue, stateIdValue, budgets) {
  const [simulationId, stateId] = [Number(simulationIdValue), Number(stateIdValue)];
  const category = budgets.categories.find((entry) => entry.key === STATE_BUDGET.EDUCATION);
  if (!category || await hasUniversity(simulationId, stateId)) return budgets;
  const input = await buildMinistryInput('education', await loadMinistryContext(simulationId, 'education'), stateId);
  const option = await loadMandateOptionState(stateId, findDirectiveOption('education').key, 'education');
  const premier = await loadMandateOptionState(stateId, 'premier.budget', PREMIER_POST);
  const { cycleTurns } = normalizePremierParams('premier.budget', premier.params);
  const reserve = resolveFirstUniversityReserve({
    cities: input.cities,
    directive: { ...option.params, enabled: option.enabled },
    spare: category.balance - Math.max(0, category.mandatory) * cycleTurns
  });
  if (!reserve) return budgets;
  const universityReserve = {
    target: reserve.target,
    reserved: reserve.reserved,
    missing: reserve.missing,
    reason: resolveMissingInflowReason(reserve, category, budgets.expectedIncome)
  };
  return { ...budgets, categories: budgets.categories.map((entry) => (entry === category ? { ...entry, universityReserve } : entry)) };
}

export { withFirstUniversityReserve };

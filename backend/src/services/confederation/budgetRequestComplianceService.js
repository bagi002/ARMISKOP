import { BUDGET_COMPLIANCE_RESULT, describeBudgetCompliance, evaluateBudgetCompliance } from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';
import { listSimulationBudgetRequests, saveBudgetRequestCompliance } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';

// Ocjena koliko procenata preporuke KF republika ispunjava (REQ-SW-876, REQ-SW-1498, Issue #345/#351/#1120): poslije
// jednog budzetskog ciklusa republike njena raspodjela se poredi sa osnovom i preporukom. Ocjena je samo informacija
// za panel i izvjestaj premijera KF: bez dogadjaja odnosa i bez kazni (REQ-SW-877).
function isDue(request, turnNumber) {
  if (request.status !== PENDING_DECISION_STATUS.CONFIRMED || request.payload.compliance) return false;
  if (!request.payload.baselineShares || request.payload.checkTurn === undefined) return false;
  return turnNumber >= Math.max(Number(request.payload.checkTurn), (request.resolvedTurn ?? request.createdTurn) + 1);
}

async function checkRequest(request, turnNumber) {
  const { payload } = request;
  const evaluation = evaluateBudgetCompliance(payload, await loadBudgetShares(request.stateId));
  const compliance = { ...evaluation, turn: turnNumber };
  await saveBudgetRequestCompliance(request.id, compliance);
  request.payload = { ...payload, compliance };
  return `${describeBudgetCompliance(payload.memberName, evaluation)}.`;
}

async function loadMemberSets(simulationId, confederationIds) {
  const sets = new Map();
  for (const id of confederationIds) {
    sets.set(id, new Set((await listConfederationRules(simulationId, id)).map((member) => member.stateId)));
  }
  return sets;
}

// Vraca Map(confederationId -> tekstovi) za izvjestaj premijera KF.
async function checkBudgetRequestCompliance(simulationId, turnNumber) {
  const requests = await listSimulationBudgetRequests(simulationId);
  const byConfederation = new Map();
  requests.forEach((request) => {
    const id = Number(request.payload.confederationId);
    byConfederation.set(id, [...(byConfederation.get(id) ?? []), request]);
  });
  const members = await loadMemberSets(simulationId, [...byConfederation.keys()]);
  const texts = new Map();
  for (const [confederationId, list] of byConfederation) {
    const lines = [];
    for (const request of list.filter((entry) => isDue(entry, turnNumber))) {
      if (!members.get(confederationId)?.has(request.stateId)) {
        // Republika vise nije clanica: provjera otpada.
        await saveBudgetRequestCompliance(request.id, { result: BUDGET_COMPLIANCE_RESULT.VOID, turn: turnNumber });
        request.payload = { ...request.payload, compliance: { result: BUDGET_COMPLIANCE_RESULT.VOID } };
        continue;
      }
      lines.push(await checkRequest(request, turnNumber));
    }
    if (lines.length) texts.set(confederationId, lines);
  }
  return texts;
}

export { checkBudgetRequestCompliance };

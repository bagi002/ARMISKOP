import { BUDGET_COMPLIANCE_RESULT, describeBudgetCompliance, evaluateBudgetCompliance } from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';
import { listSimulationBudgetRequests, saveBudgetRequestCompliance } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';

// Provjera da li republika slijedi budzetsku preporuku KF (REQ-SW-876, Issue #345/#351): poslije jednog budzetskog
// ciklusa republike poredi se raspodjela preporucenih kasa sa onom pri slanju. Ishod je samo informacija za panel
// i izvjestaj premijera KF: bez dogadjaja odnosa i bez kazni (REQ-SW-877).
function isDue(request, turnNumber) {
  if (request.status !== PENDING_DECISION_STATUS.CONFIRMED || request.payload.compliance) return false;
  if (!request.payload.baselineShares || request.payload.checkTurn === undefined) return false;
  return turnNumber >= Math.max(Number(request.payload.checkTurn), (request.resolvedTurn ?? request.createdTurn) + 1);
}

async function checkRequest(request, turnNumber) {
  const { payload } = request;
  const evaluation = evaluateBudgetCompliance({
    pots: payload.pots,
    factors: payload.factors,
    baselineShares: payload.baselineShares,
    currentShares: await loadBudgetShares(request.stateId),
    recommendedShares: payload.recommendedShares ?? null
  });
  const compliance = { ...evaluation, turn: turnNumber };
  await saveBudgetRequestCompliance(request.id, compliance);
  request.payload = { ...payload, compliance };
  return `${describeBudgetCompliance(payload.memberName, payload.pots, evaluation)}.`;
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

import {
  BUDGET_COMPLIANCE_RESULT, BUDGET_REQUEST_KIND, describeBudgetRequest, resolveConfederationFunding
} from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS, resolvePendingExpiry } from '../../../../shared/government/index.js';
import { listConfederationBudgetRequests, saveBudgetRequestCompliance } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { insertPendingDecision, resolvePendingDecision } from '../../repositories/government/pendingDecisionRepository.js';
import { buildMemberBudgetRequest, loadUniversityStats } from './budgetRequestPayloadService.js';

// Budzetske preporuke KF republikama (REQ-SW-856, REQ-SW-857, REQ-SW-879, Issue #337/#351). Salju se kada premijer
// KF primijeni budzet ili rucno iz panela KF (REQ-SW-874). Preporuka je samo obavjestenje: upisuje se odmah kao
// primljena (bez odluke na cekanju i bez posljedica na odnos). AI vlada republike je prati koliko zeli i moze
// (REQ-SW-1498), a igrac je vidi na Ekonomiji republike (REQ-SW-880).
const RECEIVED_NOTE = 'Preporuka KF primljena (obavještenje, bez odgovora).';

// Nova preporuka zamjenjuje raniju neprovjerenu preporuku iste KF istoj republici i njena provjera otpada, osim kad je
// ocjena na redu bas u ovom potezu: tada je upisuje provjera poslije budzeta vlada (REQ-SW-1498).
async function supersedeEarlier(simulationId, payload, turnNumber, known = null) {
  const requests = known ?? await listConfederationBudgetRequests(simulationId, payload.confederationId);
  for (const entry of requests) {
    if (entry.stateId !== Number(payload.memberId) || entry.payload.compliance) continue;
    if (Number(entry.payload.checkTurn) <= Number(turnNumber) && entry.createdTurn < Number(turnNumber)) continue;
    await saveBudgetRequestCompliance(entry.id, { result: BUDGET_COMPLIANCE_RESULT.VOID, turn: turnNumber, superseded: true });
  }
}

// Upis preporuke kao primljene odluke republike; vraca tekst za izvjestaj premijera KF.
async function dispatchBudgetRequest(simulationId, { payload, turnNumber, known = null }) {
  await supersedeEarlier(simulationId, payload, turnNumber, known);
  const summary = describeBudgetRequest(payload);
  const id = await insertPendingDecision({
    simulationId, stateId: payload.memberId, post: 'premier', optionKey: 'premier.budget', kind: BUDGET_REQUEST_KIND,
    payload, summary, createdTurn: turnNumber, expiresTurn: resolvePendingExpiry(turnNumber)
  });
  await resolvePendingDecision(id, { status: PENDING_DECISION_STATUS.CONFIRMED, turnNumber, note: RECEIVED_NOTE });
  return summary;
}

async function loadDispatchContext(simulationId) {
  return { universityStats: await loadUniversityStats(simulationId) };
}

// Doprinos clanica za rucnu preporuku: posljednji poznat iz ciklusa budzeta KF, inace prosjek doprinosa clanica.
function resolveManualFunding(requests, members) {
  const known = [...requests].reverse().find((entry) => entry.payload?.kfCuts?.delegated !== undefined && !entry.payload.manual);
  if (known) return known.payload.kfCuts;
  return resolveConfederationFunding(members.map((member) => ({ grossIncome: 0, contributionPercent: member.contributionPercent })));
}

// Stare odluke na cekanju (prije #351) vise ne traze odgovor: potvrda ih samo zatvara, bez posljedica.
async function executeConfederationBudgetRequest() {
  return 'Preporuka KF primljena k znanju.';
}

// Vraca tekstove za izvjestaj premijera KF. funding = doprinos clanica iz budzeta KF (REQ-SW-855).
async function sendConfederationBudgetRequests({ simulationId, confederationId, confederationName, turnNumber, cycleTurns, funding = null }) {
  const previous = await listConfederationBudgetRequests(simulationId, confederationId);
  const context = await loadDispatchContext(simulationId);
  const members = await listConfederationRules(simulationId, confederationId);
  const kfFunding = funding ?? resolveManualFunding([], members);
  const texts = [];
  for (const member of members) {
    if (previous.some((entry) => entry.stateId === member.stateId && entry.createdTurn === Number(turnNumber))) continue;
    const payload = await buildMemberBudgetRequest(simulationId, {
      confederationId, confederationName, member, turnNumber, cycleTurns, universityStats: context.universityStats, funding: kfFunding
    });
    if (!payload) continue;
    texts.push(await dispatchBudgetRequest(simulationId, { payload, turnNumber, known: previous }));
  }
  return texts;
}

export {
  dispatchBudgetRequest, executeConfederationBudgetRequest, loadDispatchContext, resolveManualFunding, sendConfederationBudgetRequests
};

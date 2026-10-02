import { buildBoardOptions } from '../../companies/agent/agentOptionBuilder.js';
import { decideBoard } from '../../companies/agent/agentDecisionPolicy.js';
import { parameterMap } from '../../companies/agentParameterCatalog.js';
import { getEstimate, setEstimate } from '../../repositories/simulationCompanyMemoryRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { buildAgentSnapshot } from './companyAgentSnapshot.js';
import { applyBoardDecision } from './companyBoardActions.js';
import { loadIndustryContext } from './companyContextService.js';
import { ensureSimulationCompanies } from './companySeedService.js';

// Sjednica uprave posle commit-a obracuna (REQ-SW-165): isti presek trzista za sve firme, odluke po pravilima
// i parametrima firme, primena stabilnim redosledom u zasebnoj transakciji po firmi; jednom po potezu.
async function decideCompany(context, company) {
  const snapshot = await buildAgentSnapshot(context, company);
  const options = buildBoardOptions(snapshot);
  const parameters = parameterMap(context.parametersByCompany.get(company.id));
  const output = decideBoard(options, {
    researchBudget: snapshot.finance.developmentFund * parameters.researchShare,
    inCrisis: company.status === 'crisis',
    learningEnabled: context.policy.learningEnabled
  });
  return { company, snapshot, options, decision: { source: 'rules', output } };
}

async function runCompanyBoardMeeting(simulationId) {
  await ensureSimulationCompanies(simulationId);
  const context = await loadIndustryContext(simulationId);
  const turn = context.timeline.turn;
  const summary = [];

  for (const company of [...context.companies].sort((left, right) => left.code.localeCompare(right.code))) {
    const marker = await getEstimate(company.id, 'board:lastTurn');
    if (marker?.turn === turn) continue;
    const entry = await decideCompany(context, company);
    await withTransaction(async () => {
      await applyBoardDecision(context, entry);
      await setEstimate(company.id, 'board:lastTurn', { turn }, turn);
    });
    summary.push({ companyId: company.id, actions: entry.decision.output.actions.length });
  }
  return summary;
}

export { runCompanyBoardMeeting };

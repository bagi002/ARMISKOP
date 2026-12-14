import { seedSimulationCompanies } from '../companies/companySeedService.js';
import { loadIndustryContext } from '../companies/companyContextService.js';
import { releasePendingFunds } from '../companies/contractFundsService.js';
import { processProjects } from './turnProjects.js';
import { processCompanyCosts } from './turnCosts.js';
import { processDeliveries } from './turnDeliveries.js';
import { learnCompanyTurn } from '../companies/companyAgentKernel.js';
import { processOperations } from './turnOperations.js';
import { processInstallments } from './turnPayments.js';
import { runCompanyProduction } from './turnProduction.js';
import { expediteUrgentBatches, loadUrgentBatchIds } from './turnWarSupply.js';

// Obracun nabavke i proizvodnje (REQ-SW-165). Poziva se unutar transakcije sledeceg poteza,
// posle upisa novog datuma, pa svi koraci vide novi potez; greska vraca ceo potez.
async function runProcurementTurn(simulationId) {
  await seedSimulationCompanies(simulationId);

  let context = await loadIndustryContext(simulationId);
  await releasePendingFunds(simulationId, context.contracts, context.timeline.turn);
  context = await loadIndustryContext(simulationId);
  await processInstallments(simulationId, context.contracts, context.timeline.turn);

  context = await loadIndustryContext(simulationId);
  const urgentBatchIds = await loadUrgentBatchIds(context);
  for (const company of context.companies) {
    await runCompanyProduction(context, company, urgentBatchIds);
  }

  context = await loadIndustryContext(simulationId);
  if (urgentBatchIds.size) {
    await expediteUrgentBatches(context, urgentBatchIds);
    context = await loadIndustryContext(simulationId);
  }
  await processDeliveries(context);
  await processProjects(context);

  context = await loadIndustryContext(simulationId);
  for (const company of context.companies) {
    await processCompanyCosts(context, company);
  }

  context = await loadIndustryContext(simulationId);
  await processOperations(context);
  await learnCompanyTurn(context);
}

export { runProcurementTurn };

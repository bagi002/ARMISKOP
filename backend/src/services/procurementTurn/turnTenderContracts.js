import { resolveUnitCost } from '../../companies/productCostPolicy.js';
import { insertOrder } from '../../repositories/simulationCompanyAssetRepository.js';
import { updateProduct } from '../../repositories/simulationCompanyProductRepository.js';
import { findContract } from '../../repositories/simulationProcurementContractRepository.js';
import { findTenderBidWithTender, updateTender } from '../../repositories/simulationTenderRepository.js';
import { insertContractOrders, persistTenderContract } from '../companies/tenderContractService.js';

// Kraj razvoja za tender (REQ-SW-290, REQ-SW-297): model iz ugovora ulazi u probnu fazu i krece proizvodnja serija ugovora.
// Radi unutar transakcije obracuna poteza, bez sopstvene transakcije.
async function loadTenderForProject(context, project) {
  const found = await findTenderBidWithTender(context.simulationId, project.details.tenderBidId);
  return found?.tender && found.tender.status === 'development' ? found : null;
}

// Vraca ID modela ugovora ako je ugovor potpisan pri izboru ponude, inace null (stari tenderi bez ugovora).
async function startTenderProduction(context, company, project) {
  const found = await loadTenderForProject(context, project);
  if (!found?.tender.contractId) return null;
  const contract = await findContract(context.simulationId, found.tender.contractId);
  if (!contract) return null;
  const turn = context.timeline.turn;
  await updateProduct(contract.productId, { phase: 'trial', productionStatus: 'trial', launchedTurn: turn });
  const [product] = context.products.filter((entry) => entry.id === contract.productId);
  if (product?.trialUnits > 0) {
    await insertOrder({ simulationId: context.simulationId, companyId: company.id, productId: contract.productId, quantity: product.trialUnits, unitCost: resolveUnitCost(product), createdTurn: turn });
  }
  const open = contract.batches.filter((batch) => batch.status === 'pending');
  await insertContractOrders({ context, company, productId: contract.productId, batches: open, batchIds: open.map((batch) => batch.id) });
  await updateTender(found.tender.id, { status: 'awarded' });
  return contract.productId;
}

// Tender dodeljen pre REQ-SW-297: ugovor nastaje tek sada, za upravo lansirani model.
async function createTenderContract(context, company, project, productId) {
  const found = await loadTenderForProject(context, project);
  if (!found || found.tender.contractId) return null;
  const contractId = await persistTenderContract({
    context, company, tender: found.tender, bid: found.bid, productId, readyTurn: context.timeline.turn, withOrders: true
  });
  await updateTender(found.tender.id, { status: 'awarded', contractId });
  return contractId;
}

export { createTenderContract, startTenderProduction };

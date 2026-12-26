import { isClearanceOver, resolveScrapValue } from '../../companies/clearancePolicy.js';
import { DORMANCY_RULES } from '../../companies/companyConstants.js';
import { clearFreeStock } from '../../repositories/simulationCompanyInventoryRepository.js';
import { recordLedger } from '../../repositories/simulationCompanyRepository.js';

// Posljednji model ostaje u ponudi po narudzbi, ali ni njegova zaliha ne stoji u skladistu godinama bez kupca.
function isStockAbandoned(product) {
  return Boolean(product.isLastModel) && product.turnsWithoutOrders >= 2 * DORMANCY_RULES.noOrderTurns;
}

// Rasprodaja starija od osam poteza (REQ-SW-1493): slobodan ostatak ide u izvoz ili otpis i model napusta ponudu.
// Komadi iz otvorenih pregovora cekaju, da kupcu ponuda ne propadne. Vraca slobodnu zalihu poslije izvoza.
async function finishClearance(context, company, product) {
  const turn = context.timeline.turn;
  if (product.freeStock <= 0 || !(isClearanceOver(product, turn) || isStockAbandoned(product)) || context.heldStockByProduct?.get(product.id) > 0) return product.freeStock;
  await clearFreeStock(product.id);
  await recordLedger({
    simulationId: context.simulationId, companyId: company.id, turn, entryType: 'export', amount: resolveScrapValue(product, product.freeStock),
    referenceType: 'product', referenceId: product.id, note: `Izvoz neprodate zalihe: ${product.freeStock} × ${product.name}`
  });
  return 0;
}

export { finishClearance };

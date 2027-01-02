import { invalidatePhaseCache } from '../../repositories/cache/phaseCache.js';
import { disbandArmyUnit, saveReformTurn } from '../../repositories/defense/armyReformRepository.js';
import { sellSimulationArmyWeaponStack } from '../../repositories/simulationArmyWeaponSaleRepository.js';
import { attempt } from '../general/generalReport.js';

// Izvršenje reforme vojske (REQ-SW-1532, REQ-SW-1534); radnja koja ne uspije ide u preskočeno.
async function executeReform({ simulationId, plan, report }) {
  for (const { armyId, turnNumber } of plan.reformTurns ?? []) await saveReformTurn(armyId, turnNumber);
  for (const action of plan.actions) {
    if (action.kind === 'disband') {
      await attempt(report, action.reason, () => disbandArmyUnit(simulationId, action.armyId, action.groupId));
      continue;
    }
    await attempt(report, action.reason, () => sellSimulationArmyWeaponStack(simulationId, action.armyId, action.stackId, {
      buyerType: 'state', quantity: action.quantity, factorPercent: action.factorPercent, buyerArmyId: action.buyerArmyId
    }));
  }
  // Naoružanje, jedinice i budžeti su promijenjeni, pa sljedeća opcija čita svježe stanje (REQ-SW-562). Potez reforme se
  // uvijek čita iz baze, pa sam po sebi ne briše keš.
  if (plan.actions.length) invalidatePhaseCache();
}

export { executeReform };

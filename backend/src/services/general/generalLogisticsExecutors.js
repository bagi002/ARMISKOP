import { SOLDIER_SALARY } from '../../../../shared/weapons/unitFormationPolicy.js';
import { resolveUnitBranch } from '../../../../shared/weapons/armyBranchPolicy.js';
import { refillGroupFromReserve } from '../../repositories/simulationArmyRefillRepository.js';
import { createSimulationArmyGroup, updateSimulationArmyGroup } from '../../repositories/simulationArmyStructureGroupRepository.js';
import { retireSimulationArmyWeaponStack } from '../../repositories/simulationArmyStructureWeaponMovementRepository.js';
import { modernizeSimulationArmyWeaponStack } from '../../repositories/simulationArmyStructureWeaponModernizationRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { cancelContractRemainder } from '../companies/contractService.js';
import { awardBestBid } from '../companies/tenderDeadlineService.js';
import { createTender } from '../companies/tenderService.js';
import { buyBestAvailable } from './generalMarketService.js';
import { attempt } from './generalReport.js';
import { newestGroupId } from './generalUnitExecutors.js';
import { requestUnitFormation, resolveExileFormation } from '../exile/unitFormationApprovalService.js';

function branchParentId(army, unitType) {
  const kind = resolveUnitBranch(unitType);
  return army.groups.find((group) => group.branchKind === kind)?.id ?? null;
}

// Izvrsioci generala za naoruzanje i ljude (REQ-SW-395, REQ-SW-397).
async function executeRetire({ simulationId, armyId, plan, report }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => retireSimulationArmyWeaponStack(simulationId, armyId, action.stackId, { quantity: action.quantity }));
  }
}

async function executeRefill({ simulationId, armyId, plan, report }) {
  for (const action of plan.actions) {
    const moved = await attempt(report, action.reason, () => withTransaction(() => refillGroupFromReserve(simulationId, armyId, action.groupId)));
    if (moved === null || !report.actions.length) continue;
    // Bez premjestenog komada (jedinica nema mjesta, Rezervu su uzele prethodne) radnja se ne prijavljuje.
    if (moved === 0 || moved === true) {
      report.actions.pop();
      report.skipped.push({ text: `${action.name ?? 'Jedinica'}: Rezerva nema odgovarajuce oruzje za ovu jedinicu` });
    } else report.actions[report.actions.length - 1].text += ` (premjesteno ${moved} komada)`;
  }
}

async function executeRecruit({ simulationId, armyId, context, plan, report }) {
  const exile = plan.actions.some((action) => action.kind === 'newUnit') ? await resolveExileFormation(simulationId, armyId) : null;
  const groupById = new Map(context.army.groups.map((group) => [group.id, group]));
  for (const action of plan.actions) {
    if (action.kind === 'staff') {
      const group = groupById.get(action.groupId);
      const done = await attempt(report, action.reason, async () => {
        await updateSimulationArmyGroup(simulationId, armyId, action.groupId, {
          parentGroupId: group?.parentId ?? null, personnel: action.personnel
        });
        // Posle dopune ljudi: puske iz Rezerve do novog kapaciteta (REQ-SW-561).
        if (group && action.personnel > group.personnel) {
          await withTransaction(() => refillGroupFromReserve(simulationId, armyId, action.groupId));
        }
      });
      if (done && group) report.spent += Math.max(0, action.personnel - group.personnel) * SOLDIER_SALARY.active;
    } else if (action.kind === 'newUnit' && exile) {
      // Vlada u egzilu trazi od maticne drzave odobrenje za formiranje (REQ-SW-831).
      await attempt(report, `Zahtjev maticnoj drzavi: ${action.reason}`, () => requestUnitFormation(simulationId, armyId, exile, {
        type: 'unit', parentGroupId: branchParentId(context.army, action.unitType), unitType: action.unitType, personnel: action.personnel, nameIsAuto: true
      }));
    } else if (action.kind === 'newUnit') {
      const parentGroupId = branchParentId(context.army, action.unitType);
      const done = await attempt(report, action.reason, async () => {
        await createSimulationArmyGroup(simulationId, armyId, {
          type: 'unit', parentGroupId, unitType: action.unitType, personnel: action.personnel, nameIsAuto: true, eliteLevel: action.eliteLevel,
          mapCell: action.mapCell ?? null
        });
        const unitId = await newestGroupId(armyId, 'unit');
        await withTransaction(() => refillGroupFromReserve(simulationId, armyId, unitId));
      });
      if (done) report.spent += action.personnel * SOLDIER_SALARY.active;
    }
  }
}

function modernizedName(name, level) {
  return `${String(name).replace(/\s+M\d+$/, '')} M${level + 1}`;
}

async function executeModernize({ simulationId, armyId, plan, report }) {
  for (const action of plan.actions) {
    const done = await attempt(report, action.reason, () => modernizeSimulationArmyWeaponStack(simulationId, armyId, action.stackId, {
      quantity: action.quantity, name: modernizedName(action.name, action.level)
    }));
    if (done) report.spent += action.cost;
  }
}

async function executeProcurementAction({ simulationId, armyId, stateId, action, report }) {
  if (action.kind === 'cancel') {
    await attempt(report, action.reason, () => cancelContractRemainder(simulationId, action.contractId));
    return;
  }
  const tender = await attempt(report, action.reason, () => createTender(simulationId, {
    stateId, armyId, category: action.category, quantity: action.quantity, deadlineInTurns: action.deadlineInTurns
  }));
  if (!tender || tender === true) return;
  // General odmah bira ponudu (REQ-SW-504); bez vazece ponude tender ostaje otvoren do roka (REQ-SW-289).
  const bid = await awardBestBid(simulationId, tender, { autoAwarded: false, preferProducts: true });
  if (!bid) {
    report.skipped.push({ text: `Tender ${action.category}: nijedna ponuda nije prihvatljiva, tender ceka rok` });
    return;
  }
  const what = bid.kind === 'development' ? `razvoj novog modela (${bid.companyName ?? 'kompanija'})` : `${bid.productName ?? 'proizvod'} (${bid.companyName ?? 'kompanija'})`;
  report.actions.push({ text: `Tender ${action.category}: izabrana ponuda ${what} x${bid.quantity}, ugovor ${Math.round(bid.totalValue)}` });
}

async function executeBuy({ simulationId, armyId, stateId, context, plan, params, report }) {
  let budget = Math.max(0, context.army.spendable) * params.budgetSharePercent / 100;
  for (const action of plan.actions) {
    if (action.kind === 'cancel' || action.kind === 'tender') {
      await executeProcurementAction({ simulationId, armyId, stateId, action, report });
      continue;
    }
    if (budget <= 0) {
      report.skipped.push({ text: `${action.name}: budzet za kupovinu je potrosen` });
      continue;
    }
    try {
      const offer = action.offer ?? context.army.offers?.[action.category] ?? { productId: action.productId, name: action.name };
      const result = await buyBestAvailable(simulationId, {
        offer, quantity: action.quantity, stateId, armyId, reserveGroupId: context.army.reserveGroupId, budget
      });
      if (result.skipped) {
        report.skipped.push({ text: `Kupovina nije uspjela - ${result.skipped}` });
        continue;
      }
      budget -= result.cost;
      report.spent += result.cost;
      report.actions.push({ text: `${result.name} x${result.quantity}: ugovor ${Math.round(result.total)} (sada ${Math.round(result.cost)}), isporuka u Rezervu` });
    } catch (error) {
      report.skipped.push({ text: `${action.name}: ${error.message}` });
    }
  }
}

export { executeBuy, executeModernize, executeRecruit, executeRefill, executeRetire };

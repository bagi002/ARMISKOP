import {
  INDEPENDENCE_AID,
  resolveMoneyAid,
  resolveWeaponAidQuantity,
  shouldSendVolunteers
} from '../../../../shared/diplomacy/independenceAidPolicy.js';
import { run } from '../../config/database.js';
import {
  findRecipientArmy,
  hasSentVolunteers,
  listReserveStacks,
  listVolunteerCandidates
} from '../../repositories/independenceWar/independenceAidSupportRepository.js';
import { transferSimulationArmyGroupToArmy } from '../../repositories/simulationArmyCrossGroupTransferRepository.js';
import { relocateWeaponStackQuantityInTransaction, resolveWeaponRelocationTarget } from '../../repositories/simulationArmyWeaponRelocation.js';
import { ensurePeaceArmsLimitAllowsPurchase } from '../../repositories/simulationPeaceObligationRepository.js';
import { applyStateBudgetTransfer } from '../../repositories/simulationStateBudgetTransferRepository.js';
import { ensureNoUnArmsTradeEmbargo } from '../../repositories/simulationUnMeasureEnforcementRepository.js';
import { resolveUnPurchaseRestrictionForState } from '../../repositories/simulationUnPolicyReadRepository.js';
import { loadFinanceState } from '../finance/financeContext.js';

// Tri vrste pomoci zaracenoj strani u ratu za nezavisnost (REQ-SW-907). Posiljalac nije ucesnik rata.
// Novac i naoruzanje se pozivaju unutar transakcije paketa; dobrovoljci imaju sopstvenu transakciju.

// Iznos novcane pomoci; stanje kasa se cita van transakcije paketa (prognoza budzeta ima svoju).
async function resolveMoneyAidAmount(simulationId, { supporterId, intensity }) {
  const finance = await loadFinanceState(simulationId, supporterId);
  if (!finance) return 0;
  return resolveMoneyAid({ foreignBalance: finance.foreignBalance, foreignMandatory: finance.foreignMandatory, intensity });
}

// Novac: bespovratni grant iz kase Spoljne obaveze (hronika ga vec biljezi kao poklon drzavi).
async function sendMoneyAid(simulationId, { supporterId, recipientId }, amount) {
  if (!(amount > 0)) return 0;
  try {
    await applyStateBudgetTransfer(simulationId, { fromStateId: supporterId, toStateId: recipientId, amount, mode: 'grant' });
    return amount;
  } catch {
    return 0;
  }
}

// Naoruzanje: dio najslabijih stack-ova iz Rezerve posiljaoca prelazi u Rezervu prve vojske primaoca.
async function sendWeaponAid(simulationId, { supporterId, recipientId, intensity }) {
  const army = await findRecipientArmy(simulationId, recipientId);
  if (!army) return 0;
  try {
    await ensureNoUnArmsTradeEmbargo(simulationId, [supporterId, recipientId], 'Pomoc u naoruzanju');
  } catch {
    return 0;
  }
  const target = await resolveWeaponRelocationTarget(simulationId, army.armyId, army.reserveGroupId, null);
  let sent = 0;
  for (const stack of await listReserveStacks(simulationId, supporterId, INDEPENDENCE_AID.weaponMaxStacks)) {
    const quantity = resolveWeaponAidQuantity(stack.quantity, intensity);
    if (quantity < 1) continue;
    const restriction = await resolveUnPurchaseRestrictionForState(simulationId, recipientId, stack.category);
    if (restriction.isBlocked) continue;
    try {
      await ensurePeaceArmsLimitAllowsPurchase(simulationId, recipientId, stack.category, quantity);
    } catch {
      continue;
    }
    await relocateWeaponStackQuantityInTransaction(simulationId, stack, target, quantity, null);
    sent += quantity;
  }
  return sent;
}

// Dobrovoljci: jednom po ratu najmanji spreman bataljon prelazi pod komandu primaoca i pojavljuje se
// u baznom gradu njegove vojske (bez polozaja na mapi posiljaoca).
async function sendVolunteers(simulationId, { warId, supporterId, recipientId, relation }) {
  const candidates = await listVolunteerCandidates(simulationId, supporterId);
  const alreadySent = await hasSentVolunteers(simulationId, warId, supporterId);
  if (!shouldSendVolunteers({ relation, unitCount: candidates.length, alreadySent })) return null;
  const army = await findRecipientArmy(simulationId, recipientId);
  if (!army) return null;
  for (const unit of candidates) {
    try {
      await transferSimulationArmyGroupToArmy(simulationId, Number(unit.army_id), Number(unit.id), { targetArmyId: army.armyId, targetParentGroupId: null });
      await run('UPDATE simulation_army_groups SET map_cell = NULL, move_progress = 0, map_order = NULL WHERE id = ?;', [Number(unit.id)]);
      return { groupId: Number(unit.id), name: unit.name, personnel: Number(unit.personnel) };
    } catch {
      // Sledeci kandidat (npr. jedinica u prelazu zone).
    }
  }
  return null;
}

export { resolveMoneyAidAmount, sendMoneyAid, sendVolunteers, sendWeaponAid };

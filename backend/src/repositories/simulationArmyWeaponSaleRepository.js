import { all, run } from '../config/database.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { THIRD_PARTY_SALE_FACTOR_PERCENT, resolveWeaponSaleQuote } from '../../../shared/weapons/weaponSalePolicy.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import {
  ensureArmyInSimulation,
  ensureSimulationExists,
  findArmyDefaultGroupId,
  findStateBudgetInSimulation
} from './simulationArmyStructureShared.js';
import { findTransferableWeaponStack } from './simulationArmyStructureWeaponMovementRepository.js';
import { ensureTargetArmyForTransfer } from './simulationArmyCrossTransferShared.js';
import {
  reduceSourceWeaponStack,
  relocateWeaponStackQuantityInTransaction,
  resolveWeaponRelocationTarget
} from './simulationArmyWeaponRelocation.js';
import { ensurePeaceArmsLimitAllowsPurchase } from './simulationPeaceObligationRepository.js';
import { ensureNoUnArmsTradeEmbargo } from './simulationUnMeasureEnforcementRepository.js';
import { resolveUnPurchaseRestrictionForState } from './simulationUnPolicyReadRepository.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { recordStateIncome } from './simulationStateIncomeLedgerRepository.js';
import { ensureMilitaryBudget } from '../services/armyBudget/armyBudgetGuard.js';
import { scaleByBonus } from '../../../shared/government/index.js';
import { loadStateGovernmentBonuses } from './simulationGovernmentBonusRepository.js';
import { sendExcessAfterRiflesLeft } from './simulationArmyExcessRepository.js';
import { resolveTradeDiscountShare } from './diplomacy/diplomacyAccessRepository.js';

async function ensureStackNotInBattle(stack) {
  const [row] = await all(
    `SELECT b.name FROM simulation_battle_engagements e
     INNER JOIN simulation_battles b ON b.id = e.battle_id
     WHERE e.status = 'active' AND e.group_id = ? LIMIT 1;`,
    [stack.group_id]
  );
  if (row) {
    throw new Error(`Naoružanje je angažovano u aktivnoj bitci "${row.name}". Povucite jedinicu iz bitke prije prodaje.`);
  }
}

async function ensureRegularState(simulationId, stateId, label) {
  const [row] = await all('SELECT name, is_un_entity FROM simulation_states WHERE simulation_id = ? AND id = ?;', [
    simulationId,
    stateId
  ]);
  if (!row) throw new Error(`${label} nije pronađena u simulaciji.`);
  if (Number(row.is_un_entity) === 1) throw new Error('Naoružanje UN vojski ne može se prodavati niti kupovati prodajom.');
  return row;
}

// Trgovinski izaslanik u vladi prodavca (REQ-SW-308): prodavac dobija vise; kupac placa dogovorenu cenu.
async function creditSeller(simulationId, sellerStateId, amount) {
  const credited = scaleByBonus(amount, await loadStateGovernmentBonuses(sellerStateId), 'weaponSaleIncome');
  await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE simulation_id = ? AND id = ?;', [
    credited,
    simulationId,
    sellerStateId
  ]);
  await recordStateIncome(sellerStateId, STATE_INCOME.WEAPON_SALE, credited);
}

async function inTransaction(work) {
  await run('BEGIN TRANSACTION;');
  try {
    await work();
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

// Treca strana: komadi izlaze iz igre, a prodavac dobija 80% trzisne cene po komadu.
async function sellToThirdParty(simulationId, sellerStateId, stack, quantity) {
  await ensureNoUnArmsTradeEmbargo(simulationId, [sellerStateId], 'Prodaja naoružanja trećoj strani');
  const quote = resolveWeaponSaleQuote(resolveWeaponPrice(stack), quantity, THIRD_PARTY_SALE_FACTOR_PERCENT);
  await inTransaction(async () => {
    await reduceSourceWeaponStack(stack, quantity);
    await sendExcessAfterRiflesLeft(simulationId, stack);
    await creditSeller(simulationId, sellerStateId, quote.total);
  });
}

// Druga drzava: komadi prelaze u vojsku kupca sa svim karakteristikama; kupac placa dogovorenu cenu.
async function sellToState(simulationId, armyId, sellerStateId, stack, payload) {
  const buyerArmy = await ensureTargetArmyForTransfer(simulationId, armyId, payload.buyerArmyId);
  const buyerStateId = Number(buyerArmy.state_id);
  if (buyerStateId === sellerStateId) {
    throw new Error('Kupac mora biti druga država; za vojske iste države koristite prebacivanje u drugu vojsku.');
  }
  await ensureRegularState(simulationId, buyerStateId, 'Država kupac');
  await ensureNoUnArmsTradeEmbargo(simulationId, [sellerStateId, buyerStateId], 'Prodaja naoružanja drugoj državi');
  const restriction = await resolveUnPurchaseRestrictionForState(simulationId, buyerStateId, stack.category);
  if (restriction.isBlocked) throw new Error(restriction.message);
  await ensurePeaceArmsLimitAllowsPurchase(simulationId, buyerStateId, stack.category, payload.quantity);

  const baseQuote = resolveWeaponSaleQuote(resolveWeaponPrice(stack), payload.quantity, payload.factorPercent);
  const discountShare = await resolveTradeDiscountShare(simulationId, sellerStateId, buyerStateId);
  const quote = { ...baseQuote, total: Math.round(baseQuote.total * (1 - discountShare) * 100) / 100 };
  const buyerBudget = Number((await findStateBudgetInSimulation(simulationId, buyerStateId))?.starting_budget ?? 0);
  if (quote.total > buyerBudget) {
    throw new Error(`Država kupac nema dovoljno budžeta (potrebno ${quote.total.toLocaleString('sr-RS')} EUR).`);
  }
  const targetGroupId = payload.buyerGroupId ?? (await findArmyDefaultGroupId(simulationId, payload.buyerArmyId));
  const target = await resolveWeaponRelocationTarget(simulationId, payload.buyerArmyId, targetGroupId, null);

  const budgetOptions = await ensureMilitaryBudget({
    stateId: buyerStateId, armyId: payload.buyerArmyId, category: STATE_EXPENSE.WEAPON_PURCHASE, amount: quote.total,
    makeError: (message) => new Error(message)
  });
  await inTransaction(async () => {
    await relocateWeaponStackQuantityInTransaction(simulationId, stack, target, payload.quantity, null);
    const debit = await run(
      'UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE simulation_id = ? AND id = ? AND starting_budget >= ?;',
      [quote.total, simulationId, buyerStateId, quote.total]
    );
    if (Number(debit.changes ?? 0) !== 1) throw new Error('Država kupac nema dovoljno budžeta za ovu kupovinu.');
    await recordStateExpense(buyerStateId, STATE_EXPENSE.WEAPON_PURCHASE, quote.total, budgetOptions);
    await creditSeller(simulationId, sellerStateId, quote.total);
  });
}

async function sellSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  await ensureSimulationExists(simulationId);
  const armyRow = await ensureArmyInSimulation(simulationId, armyId);
  const sellerStateId = Number(armyRow.state_id);
  await ensureRegularState(simulationId, sellerStateId, 'Država prodavac');
  const stack = await findTransferableWeaponStack(simulationId, armyId, stackId, payload.quantity, 'prodaju');
  await ensureStackNotInBattle(stack);

  if (payload.buyerType === 'third_party') {
    await sellToThirdParty(simulationId, sellerStateId, stack, payload.quantity);
  } else {
    await sellToState(simulationId, armyId, sellerStateId, stack, payload);
  }

  return findSimulationArmyStructureById(simulationId, armyId);
}

export { sellSimulationArmyWeaponStack };

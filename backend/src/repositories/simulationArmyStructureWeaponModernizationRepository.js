import { resolveModernizationQuote } from '../models/weaponPricingPolicy.js';
import {
  applyCondition,
  resolveArmyStackCondition,
  resolveBaseStats,
  resolveRefitAfterModernization
} from '../models/weaponAgingPolicy.js';
import { run } from '../config/database.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { resolveModernizedName } from '../../../shared/weapons/modernizationNames.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { presentChangedArmy } from './simulationArmyViewScope.js';
import {
  ensureArmyInSimulation,
  ensureSimulationExists,
  findArmyWeaponStackRow,
  findSimulationCurrentDate,
  findStateBudgetInSimulation
} from './simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';
import { rememberWeaponModernizationPreset } from './simulationWeaponModernizationPresetRepository.js';
import { ensureMilitaryBudget } from '../services/armyBudget/armyBudgetGuard.js';
import { loadModernizationCostFactor } from '../services/developmentCompany/developmentStatePerks.js';

const MAX_MODERNIZATION_LEVEL = 3;

function resolveBaseModernizationQuote(sourceStack) {
  return resolveModernizationQuote({ category: sourceStack.category, ...resolveBaseStats(sourceStack) });
}

// Modernizacija podize bazne parametre i podmladjuje stack, pa se tekuci parametri odmah preracunavaju.
function resolveModernizedStackSignature(sourceStack, modernizedName, currentDate) {
  const sourceSignature = resolveStackMergeSignature(sourceStack);
  const { after: baseAfter } = resolveBaseModernizationQuote(sourceStack);
  const refitMonths = resolveRefitAfterModernization(sourceStack, currentDate);
  const condition = resolveArmyStackCondition({ ...sourceStack, refit_months: refitMonths }, currentDate);

  return {
    ...sourceSignature,
    name: modernizedName,
    ...applyCondition(baseAfter, condition),
    baseAttack: baseAfter.attack,
    baseDefense: baseAfter.defense,
    baseHealth: baseAfter.health,
    refitMonths,
    modernizationLevel: sourceSignature.modernizationLevel + 1
  };
}

async function modernizeSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  await ensureSimulationExists(simulationId);
  const armyRow = await ensureArmyInSimulation(simulationId, armyId);
  const sourceStack = await findArmyWeaponStackRow(simulationId, armyId, stackId);

  if (!sourceStack) {
    throw new Error('Stack naoružanja nije pronađen u izabranoj vojsci.');
  }

  const sourceQuantity = Number(sourceStack.quantity);

  if (payload.quantity > sourceQuantity) {
    throw new Error('Količina za modernizaciju je veća od dostupne količine u stack-u.');
  }

  const sourceModernizationLevel = Number(sourceStack.modernization_level ?? 0);

  if (sourceModernizationLevel >= MAX_MODERNIZATION_LEVEL) {
    throw new Error('Izabrani stack je već dostigao maksimalni nivo modernizacije (3).');
  }

  const stateBudgetRow = await findStateBudgetInSimulation(simulationId, Number(armyRow.state_id));

  if (!stateBudgetRow) {
    throw new Error('Država ove vojske nije pronađena u simulaciji.');
  }

  const quote = resolveBaseModernizationQuote(sourceStack);
  if (!quote.hasGain) throw new Error('Naoružanje je već na maksimumu svoje kategorije, pa modernizacija ne donosi ništa.');
  const modernizationUnitCost = quote.unitCost * await loadModernizationCostFactor(Number(simulationId), armyRow.state_id);
  const modernizationCost = modernizationUnitCost * Number(payload.quantity);
  const stateBudget = Number(stateBudgetRow.starting_budget ?? 0);

  if (modernizationCost > stateBudget) {
    throw new Error('Država nema dovoljno budžeta za modernizaciju ovog naoružanja.');
  }
  const budgetOptions = await ensureMilitaryBudget({
    stateId: armyRow.state_id, armyId, category: STATE_EXPENSE.WEAPON_MODERNIZATION, amount: modernizationCost,
    makeError: (message) => new Error(message)
  });

  const currentDate = await findSimulationCurrentDate(simulationId);
  const modernizedName = payload.name ?? resolveModernizedName(sourceStack.name, sourceModernizationLevel);
  const modernizedSignature = resolveModernizedStackSignature(sourceStack, modernizedName, currentDate);

  await run('BEGIN TRANSACTION;');

  try {
    if (payload.quantity >= sourceQuantity) {
      await run(
        `
          DELETE FROM simulation_army_weapon_stacks
          WHERE id = ?;
        `,
        [stackId]
      );
    } else {
      await run(
        `
          UPDATE simulation_army_weapon_stacks
          SET quantity = quantity - ?
          WHERE id = ?;
        `,
        [payload.quantity, stackId]
      );
    }

    await upsertWeaponStackInGroup(
      simulationId,
      armyId,
      Number(sourceStack.group_id),
      modernizedSignature,
      payload.quantity,
      { capacity: 'skip' }
    );

    const budgetUpdateResult = await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget - ?
        WHERE simulation_id = ? AND id = ? AND starting_budget >= ?;
      `,
      [modernizationCost, simulationId, armyRow.state_id, modernizationCost]
    );

    if (Number(budgetUpdateResult.changes ?? 0) !== 1) {
      throw new Error('Država nema dovoljno budžeta za modernizaciju ovog naoružanja.');
    }
    await recordStateExpense(armyRow.state_id, STATE_EXPENSE.WEAPON_MODERNIZATION, modernizationCost, budgetOptions);

    await rememberWeaponModernizationPreset(simulationId, {
      sourceName: sourceStack.name,
      sourceModernizationLevel,
      modernizedName
    });

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return presentChangedArmy(simulationId, armyId);
}

export { modernizeSimulationArmyWeaponStack };

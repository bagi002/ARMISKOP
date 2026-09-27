import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { run } from '../config/database.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import {
  distributeWeaponStackAcrossUnits,
  findRequiredUnitTargetsForHolding
} from './simulationArmyStructureDistributionRepository.js';
import {
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  findArmyDefaultGroupId,
  findMarketWeaponInSimulation,
  findStateBudgetInSimulation,
  findSimulationCurrentDate
} from './simulationArmyStructureShared.js';
import { resolveUnPurchaseRestrictionForState } from './simulationUnPolicyReadRepository.js';
import { ensurePeaceArmsLimitAllowsPurchase } from './simulationPeaceObligationRepository.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';

// Tekuci (zastareli) parametri market stavke postaju bazni parametri kupljenog stacka.
function resolveWeaponStackSignature(marketWeaponRow, purchaseDate, modernizationLevel) {
  return {
    market_weapon_id: marketWeaponRow.id,
    name: marketWeaponRow.name,
    category: marketWeaponRow.category,
    attack: marketWeaponRow.attack,
    defense: marketWeaponRow.defense,
    health: marketWeaponRow.health,
    price: marketWeaponRow.price,
    base_attack: marketWeaponRow.attack,
    base_defense: marketWeaponRow.defense,
    base_health: marketWeaponRow.health,
    purchase_year: purchaseDate.year,
    purchase_month: purchaseDate.month,
    refit_months: 0,
    modernization_level: modernizationLevel
  };
}

async function createSimulationArmyWeaponStack(simulationId, armyId, payload) {
  await ensureSimulationExists(simulationId);
  const armyRow = await ensureArmyInSimulation(simulationId, armyId);
  const targetGroupId = payload.groupId ?? (await findArmyDefaultGroupId(simulationId, armyId));

  if (!targetGroupId) {
    throw new Error('Vojska nema dostupnu grupu za rasporedjivanje naoruzanja.');
  }

  const targetGroupRow = await ensureArmyGroupInSimulation(simulationId, armyId, targetGroupId);
  const marketWeaponRow = await findMarketWeaponInSimulation(simulationId, payload.marketWeaponId);

  if (!marketWeaponRow) {
    throw new Error('Trazeno naoruzanje sa marketa nije pronadjeno.');
  }

  const purchaseCost = resolveWeaponPrice(marketWeaponRow) * Number(payload.quantity);
  const stateBudgetRow = await findStateBudgetInSimulation(simulationId, Number(armyRow.state_id));

  if (!stateBudgetRow) {
    throw new Error('Drzava ove vojske nije pronadjena u simulaciji.');
  }

  const unPurchaseRestriction = await resolveUnPurchaseRestrictionForState(
    simulationId,
    Number(armyRow.state_id),
    marketWeaponRow.category
  );

  if (unPurchaseRestriction.isBlocked) {
    throw new Error(unPurchaseRestriction.message);
  }

  await ensurePeaceArmsLimitAllowsPurchase(simulationId, Number(armyRow.state_id), marketWeaponRow.category, payload.quantity);

  const stateBudget = Number(stateBudgetRow.starting_budget ?? 0);

  if (purchaseCost > stateBudget) {
    throw new Error('Drzava nema dovoljno budzeta za ovu kupovinu naoruzanja.');
  }

  if (targetGroupRow.group_type !== 'holding' && Array.isArray(payload.holdingDistribution)) {
    throw new Error('Rucna raspodela je dozvoljena samo kada je cilj holding grupa.');
  }

  const holdingUnitTargets =
    targetGroupRow.group_type === 'holding'
      ? await findRequiredUnitTargetsForHolding(simulationId, armyId, Number(targetGroupRow.id))
      : null;

  const purchaseDate = await findSimulationCurrentDate(simulationId);
  const stackSignature = resolveWeaponStackSignature(marketWeaponRow, purchaseDate, payload.modernizationLevel);
  const mergeSignature = resolveStackMergeSignature(stackSignature);

  await run('BEGIN TRANSACTION;');

  try {
    if (targetGroupRow.group_type === 'holding') {
      await distributeWeaponStackAcrossUnits(
        simulationId,
        armyId,
        holdingUnitTargets,
        mergeSignature,
        payload.quantity,
        payload.holdingDistribution
      );
    } else {
      await upsertWeaponStackInGroup(simulationId, armyId, targetGroupId, mergeSignature, payload.quantity);
    }

    await run(
      `
        UPDATE simulation_market_weapons
        SET sold_copies = sold_copies + ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [payload.quantity, simulationId, payload.marketWeaponId]
    );

    const budgetUpdateResult = await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget - ?
        WHERE simulation_id = ? AND id = ? AND starting_budget >= ?;
      `,
      [purchaseCost, simulationId, armyRow.state_id, purchaseCost]
    );

    if (Number(budgetUpdateResult.changes ?? 0) !== 1) {
      throw new Error('Drzava nema dovoljno budzeta za ovu kupovinu naoruzanja.');
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationArmyStructureById(simulationId, armyId);
}

export { createSimulationArmyWeaponStack };

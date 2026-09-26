import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { resolveBaseStats } from '../models/weaponAgingPolicy.js';
import { all, run } from '../config/database.js';
import {
  STACK_MERGE_DECIMAL_PLACES,
  normalizeStackMergeNumber
} from '../models/armyWeaponStackMergeModel.js';

function normalizeOptionalInteger(value) {
  return value === null || value === undefined ? null : Number(value);
}

function normalizeStackMergeSignature(stackSignature) {
  const normalized = {
    ...stackSignature,
    attack: normalizeStackMergeNumber(stackSignature.attack),
    defense: normalizeStackMergeNumber(stackSignature.defense),
    health: normalizeStackMergeNumber(stackSignature.health),
    baseAttack: normalizeStackMergeNumber(stackSignature.baseAttack ?? stackSignature.attack),
    baseDefense: normalizeStackMergeNumber(stackSignature.baseDefense ?? stackSignature.defense),
    baseHealth: normalizeStackMergeNumber(stackSignature.baseHealth ?? stackSignature.health),
    purchaseMonth: normalizeOptionalInteger(stackSignature.purchaseMonth),
    refitMonths: Math.max(0, Number(stackSignature.refitMonths ?? 0) || 0)
  };
  return { ...normalized, price: resolveWeaponPrice(normalized) };
}

function resolveStackMergeSignature(stack) {
  const baseStats = resolveBaseStats(stack);

  return normalizeStackMergeSignature({
    marketWeaponId: stack.market_weapon_id ?? null,
    name: stack.name,
    category: stack.category,
    attack: stack.attack,
    defense: stack.defense,
    health: stack.health,
    price: stack.price,
    baseAttack: baseStats.attack,
    baseDefense: baseStats.defense,
    baseHealth: baseStats.health,
    purchaseYear: stack.purchase_year ?? null,
    purchaseMonth: stack.purchase_month ?? null,
    refitMonths: stack.refit_months ?? 0,
    modernizationLevel: Number(stack.modernization_level ?? 0)
  });
}

async function findMergeableWeaponStack(simulationId, armyId, groupId, stackSignature) {
  const [existingRow] = await all(
    `
      SELECT id, quantity
      FROM simulation_army_weapon_stacks
      WHERE simulation_id = ?
        AND army_id = ?
        AND group_id = ?
        AND COALESCE(market_weapon_id, 0) = COALESCE(?, 0)
        AND name = ?
        AND category = ?
        AND ROUND(attack, ${STACK_MERGE_DECIMAL_PLACES}) = ?
        AND ROUND(defense, ${STACK_MERGE_DECIMAL_PLACES}) = ?
        AND ROUND(health, ${STACK_MERGE_DECIMAL_PLACES}) = ?
        AND ROUND(price, ${STACK_MERGE_DECIMAL_PLACES}) = ?
        AND COALESCE(purchase_year, 0) = COALESCE(?, 0)
        AND COALESCE(purchase_month, 0) = COALESCE(?, 0)
        AND COALESCE(refit_months, 0) = ?
        AND modernization_level = ?
      LIMIT 1;
    `,
    [
      simulationId,
      armyId,
      groupId,
      stackSignature.marketWeaponId,
      stackSignature.name,
      stackSignature.category,
      stackSignature.attack,
      stackSignature.defense,
      stackSignature.health,
      normalizeStackMergeNumber(stackSignature.price),
      stackSignature.purchaseYear,
      stackSignature.purchaseMonth,
      stackSignature.refitMonths,
      stackSignature.modernizationLevel
    ]
  );

  return existingRow ?? null;
}

async function upsertWeaponStackInGroup(simulationId, armyId, groupId, stackSignature, quantity) {
  const signature = normalizeStackMergeSignature(stackSignature);
  const existingRow = await findMergeableWeaponStack(simulationId, armyId, groupId, signature);

  if (existingRow) {
    await run('UPDATE simulation_army_weapon_stacks SET quantity = quantity + ? WHERE id = ?;', [quantity, existingRow.id]);
    return Number(existingRow.id);
  }

  const insertResult = await run(
    `
      INSERT INTO simulation_army_weapon_stacks (
        simulation_id, army_id, group_id, market_weapon_id, name, category,
        attack, defense, health, price, quantity,
        purchase_year, purchase_month, modernization_level,
        base_attack, base_defense, base_health, refit_months
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      simulationId,
      armyId,
      groupId,
      signature.marketWeaponId,
      signature.name,
      signature.category,
      signature.attack,
      signature.defense,
      signature.health,
      signature.price,
      quantity,
      signature.purchaseYear,
      signature.purchaseMonth,
      signature.modernizationLevel,
      signature.baseAttack,
      signature.baseDefense,
      signature.baseHealth,
      signature.refitMonths
    ]
  );

  return Number(insertResult.lastID);
}

export {
  normalizeStackMergeNumber,
  normalizeStackMergeSignature,
  resolveStackMergeSignature,
  upsertWeaponStackInGroup
};

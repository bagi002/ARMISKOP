import { all, run } from '../config/database.js';

const STACK_MERGE_DECIMAL_PLACES = 9;

function normalizeStackMergeNumber(value) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  return Number(numericValue.toFixed(STACK_MERGE_DECIMAL_PLACES));
}

function normalizeStackMergeSignature(stackSignature) {
  return {
    ...stackSignature,
    attack: normalizeStackMergeNumber(stackSignature.attack),
    defense: normalizeStackMergeNumber(stackSignature.defense),
    health: normalizeStackMergeNumber(stackSignature.health),
    price: normalizeStackMergeNumber(stackSignature.price)
  };
}

function resolveStackMergeSignature(stack) {
  return normalizeStackMergeSignature({
    marketWeaponId: stack.market_weapon_id ?? null,
    name: stack.name,
    category: stack.category,
    attack: stack.attack,
    defense: stack.defense,
    health: stack.health,
    price: stack.price,
    purchaseYear: stack.purchase_year ?? null,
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
      stackSignature.price,
      stackSignature.purchaseYear,
      stackSignature.modernizationLevel
    ]
  );

  return existingRow ?? null;
}

async function upsertWeaponStackInGroup(simulationId, armyId, groupId, stackSignature, quantity) {
  const normalizedStackSignature = normalizeStackMergeSignature(stackSignature);
  const existingRow = await findMergeableWeaponStack(simulationId, armyId, groupId, normalizedStackSignature);

  if (existingRow) {
    await run(
      `
        UPDATE simulation_army_weapon_stacks
        SET quantity = quantity + ?
        WHERE id = ?;
      `,
      [quantity, existingRow.id]
    );

    return Number(existingRow.id);
  }

  const insertResult = await run(
    `
      INSERT INTO simulation_army_weapon_stacks (
        simulation_id,
        army_id,
        group_id,
        market_weapon_id,
        name,
        category,
        attack,
        defense,
        health,
        price,
        quantity,
        purchase_year,
        modernization_level
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      simulationId,
      armyId,
      groupId,
      normalizedStackSignature.marketWeaponId,
      normalizedStackSignature.name,
      normalizedStackSignature.category,
      normalizedStackSignature.attack,
      normalizedStackSignature.defense,
      normalizedStackSignature.health,
      normalizedStackSignature.price,
      quantity,
      normalizedStackSignature.purchaseYear,
      normalizedStackSignature.modernizationLevel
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

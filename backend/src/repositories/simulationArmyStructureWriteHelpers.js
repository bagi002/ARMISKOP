import { all, run } from '../config/database.js';

function resolveStackMergeSignature(stack) {
  return {
    marketWeaponId: stack.market_weapon_id ?? null,
    name: stack.name,
    category: stack.category,
    attack: Number(stack.attack),
    defense: Number(stack.defense),
    health: Number(stack.health),
    price: Number(stack.price),
    purchaseYear: stack.purchase_year ?? null,
    modernizationLevel: Number(stack.modernization_level ?? 0)
  };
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
        AND attack = ?
        AND defense = ?
        AND health = ?
        AND price = ?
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
  const existingRow = await findMergeableWeaponStack(simulationId, armyId, groupId, stackSignature);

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
      stackSignature.marketWeaponId,
      stackSignature.name,
      stackSignature.category,
      stackSignature.attack,
      stackSignature.defense,
      stackSignature.health,
      stackSignature.price,
      quantity,
      stackSignature.purchaseYear,
      stackSignature.modernizationLevel
    ]
  );

  return Number(insertResult.lastID);
}

export { resolveStackMergeSignature, upsertWeaponStackInGroup };

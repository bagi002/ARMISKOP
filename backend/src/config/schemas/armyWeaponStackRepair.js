import { resolveDuplicateStackMergePlan } from '../../models/armyWeaponStackMergeModel.js';

// inTransaction: pozivalac vec drzi transakciju (SQLite ne dozvoljava ugnijezdenu), pa se ne otvara nova.
async function repairDuplicateArmyWeaponStacks(run, all, { inTransaction = false } = {}) {
  const stackRows = await all(`
    SELECT
      id,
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
      purchase_month,
      refit_months,
      reserve_wear_months,
      transit_kind,
      transit_ready_turn,
      modernization_level
    FROM simulation_army_weapon_stacks
    ORDER BY id;
  `);
  const mergePlan = resolveDuplicateStackMergePlan(stackRows);

  if (mergePlan.length === 0) {
    return { mergedStackCount: 0 };
  }

  if (!inTransaction) await run('BEGIN TRANSACTION;');

  try {
    let mergedStackCount = 0;

    for (const item of mergePlan) {
      await run(
        `
          UPDATE simulation_army_weapon_stacks
          SET quantity = ?, attack = ?, defense = ?, health = ?, price = ?
          WHERE id = ?;
        `,
        [item.quantity, item.attack, item.defense, item.health, item.price, item.keeperId]
      );

      for (const duplicateId of item.duplicateIds) {
        await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [duplicateId]);
        mergedStackCount += 1;
      }
    }

    if (!inTransaction) await run('COMMIT;');
    return { mergedStackCount };
  } catch (error) {
    if (!inTransaction) await run('ROLLBACK;');
    throw error;
  }
}

export { repairDuplicateArmyWeaponStacks };

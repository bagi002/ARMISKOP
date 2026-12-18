import { all, run } from '../../config/database.js';
import { applyArmyGroupNaming } from '../simulationArmyGroupNamingRepository.js';

// Razoruzanje republike vracene mirom (REQ-SW-836): vojska ne ulazi u konfederaciju u stanju iz rata.
// Republika zadrzava pjesadijske jedinice do limita vojnika; ostale jedinice i sve tesko naoruzanje
// prelaze u vojsku konfederacije (jedinice bez nadredjene formacije, tesko oruzje u njenu Rezervu).
const HEAVY_CATEGORIES = Object.freeze(['armored_vehicles', 'artillery', 'pvo', 'tanks', 'helicopters', 'aircraft']);

async function findConfederationArmy(simulationId, confederationStateId) {
  const [army] = await all(
    `SELECT a.id, g.id AS reserve_id FROM simulation_armies a
     LEFT JOIN simulation_army_groups g ON g.army_id = a.id AND COALESCE(g.is_default, 0) = 1
     WHERE a.simulation_id = ? AND a.state_id = ? AND a.is_allied_deployment = 0 ORDER BY a.id LIMIT 1;`,
    [simulationId, confederationStateId]
  );
  return army ? { id: Number(army.id), reserveId: army.reserve_id === null ? null : Number(army.reserve_id) } : null;
}

function pickKeptUnits(units, soldierLimit) {
  const kept = new Set();
  let soldiers = 0;
  units.filter((unit) => unit.unit_type === 'infantry').sort((left, right) => Number(left.personnel) - Number(right.personnel))
    .forEach((unit) => {
      if (soldiers + Number(unit.personnel) > soldierLimit) return;
      soldiers += Number(unit.personnel);
      kept.add(Number(unit.id));
    });
  return kept;
}

async function removeEmptyHoldings(simulationId, armyId) {
  for (let pass = 0; pass < 6; pass += 1) {
    const empty = await all(
      `SELECT g.id FROM simulation_army_groups g WHERE g.simulation_id = ? AND g.army_id = ? AND g.group_type = 'holding'
         AND g.branch_kind IS NULL AND NOT EXISTS (SELECT 1 FROM simulation_army_groups c WHERE c.parent_group_id = g.id);`,
      [simulationId, armyId]
    );
    if (!empty.length) return;
    for (const row of empty) await run('DELETE FROM simulation_army_groups WHERE id = ?;', [Number(row.id)]);
  }
}

async function disarmReintegratedRepublic(simulationId, republicStateId, confederationStateId, soldierLimit) {
  const target = await findConfederationArmy(simulationId, confederationStateId);
  if (!target) return { movedUnits: 0, movedHeavy: 0 };
  const armies = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ? AND is_allied_deployment = 0;', [simulationId, republicStateId]);
  let movedUnits = 0;
  let movedHeavy = 0;
  for (const { id } of armies) {
    const armyId = Number(id);
    const units = await all(
      `SELECT id, unit_type, personnel FROM simulation_army_groups
       WHERE simulation_id = ? AND army_id = ? AND group_type = 'unit' AND COALESCE(is_default, 0) = 0;`,
      [simulationId, armyId]
    );
    const kept = pickKeptUnits(units, soldierLimit);
    const moved = units.map((unit) => Number(unit.id)).filter((unitId) => !kept.has(unitId));
    for (const unitId of moved) {
      await run('UPDATE simulation_army_weapon_stacks SET army_id = ? WHERE simulation_id = ? AND group_id = ?;', [target.id, simulationId, unitId]);
      await run('UPDATE simulation_army_groups SET army_id = ?, parent_group_id = NULL, is_guerrilla = 0 WHERE id = ?;', [target.id, unitId]);
    }
    movedUnits += moved.length;
    if (target.reserveId !== null) {
      const placeholders = HEAVY_CATEGORIES.map(() => '?').join(', ');
      const heavy = await all(
        `SELECT COALESCE(SUM(quantity), 0) AS total FROM simulation_army_weapon_stacks
         WHERE simulation_id = ? AND army_id = ? AND category IN (${placeholders});`,
        [simulationId, armyId, ...HEAVY_CATEGORIES]
      );
      movedHeavy += Number(heavy[0]?.total ?? 0);
      await run(
        `UPDATE simulation_army_weapon_stacks SET army_id = ?, group_id = ?
         WHERE simulation_id = ? AND army_id = ? AND category IN (${placeholders});`,
        [target.id, target.reserveId, simulationId, armyId, ...HEAVY_CATEGORIES]
      );
    }
    await removeEmptyHoldings(simulationId, armyId);
    await applyArmyGroupNaming(simulationId, armyId);
  }
  await applyArmyGroupNaming(simulationId, target.id);
  return { movedUnits, movedHeavy };
}

export { HEAVY_CATEGORIES, disarmReintegratedRepublic };

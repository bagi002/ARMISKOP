import { all } from '../config/database.js';
async function ensureSimulationExists(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT id
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (!simulationRow) {
    throw new Error('Simulacija nije pronadjena.');
  }
}
async function findArmyRow(simulationId, armyId) {
  const [armyRow] = await all(
    `
      SELECT
        sa.id,
        sa.simulation_id,
        sa.state_id,
        sa.name,
        sa.created_at,
        sa.base_city_id,
        owner_state.name AS state_name,
        owner_state.color AS state_color
      FROM simulation_armies sa
      INNER JOIN simulation_states owner_state
        ON owner_state.id = sa.state_id
      WHERE sa.simulation_id = ? AND sa.id = ?;
    `,
    [simulationId, armyId]
  );

  return armyRow ?? null;
}
async function ensureArmyInSimulation(simulationId, armyId) {
  const armyRow = await findArmyRow(simulationId, armyId);

  if (!armyRow) {
    throw new Error('Vojska nije pronadjena u ovoj simulaciji.');
  }

  return armyRow;
}
async function findArmyGroupRow(simulationId, armyId, groupId) {
  const [groupRow] = await all(
    `
      SELECT id, simulation_id, army_id, parent_group_id, group_type, name, is_default, formation_status, formation_ready_turn,
        unit_type, personnel, auto_refill, name_is_auto, name_ordinal, branch_kind, elite_level
      FROM simulation_army_groups
      WHERE simulation_id = ? AND army_id = ? AND id = ?;
    `,
    [simulationId, armyId, groupId]
  );

  return groupRow ?? null;
}
async function ensureArmyGroupInSimulation(simulationId, armyId, groupId) {
  const groupRow = await findArmyGroupRow(simulationId, armyId, groupId);

  if (!groupRow) {
    throw new Error('Grupa nije pronadjena u izabranoj vojsci.');
  }

  return groupRow;
}
async function listArmyGroupRows(simulationId, armyId) {
  return all(
    `
      SELECT id, simulation_id, army_id, parent_group_id, group_type, name, is_default, formation_status, formation_ready_turn,
        unit_type, personnel, auto_refill, name_is_auto, name_ordinal, map_cell, branch_kind, elite_level, map_area
      FROM simulation_army_groups
      WHERE simulation_id = ? AND army_id = ?
      ORDER BY id ASC;
    `,
    [simulationId, armyId]
  );
}
const ARMY_WEAPON_STACK_COLUMNS = `id, simulation_id, army_id, group_id, market_weapon_id, name, category,
  attack, defense, health, price, quantity, purchase_year, purchase_month, modernization_level,
  base_attack, base_defense, base_health, refit_months, reserve_wear_months, transit_kind, transit_ready_turn, created_at`;

async function listArmyWeaponStackRows(simulationId, armyId) {
  return all(
    `
      SELECT ${ARMY_WEAPON_STACK_COLUMNS}
      FROM simulation_army_weapon_stacks
      WHERE simulation_id = ? AND army_id = ?
      ORDER BY id DESC;
    `,
    [simulationId, armyId]
  );
}
async function findArmyDefaultGroupId(simulationId, armyId) {
  const [defaultGroupRow] = await all(
    `
      SELECT id
      FROM simulation_army_groups
      WHERE simulation_id = ? AND army_id = ?
      ORDER BY is_default DESC, id ASC
      LIMIT 1;
    `,
    [simulationId, armyId]
  );

  return defaultGroupRow ? Number(defaultGroupRow.id) : null;
}
async function findSimulationCurrentYear(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT current_year, start_year
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (!simulationRow) {
    return null;
  }

  return Number(simulationRow.current_year ?? simulationRow.start_year);
}

async function findSimulationCurrentDate(simulationId) {
  const [simulationRow] = await all(
    'SELECT current_year, current_month, start_year FROM simulations WHERE id = ?;',
    [simulationId]
  );

  if (!simulationRow) {
    return null;
  }

  return {
    year: Number(simulationRow.current_year ?? simulationRow.start_year),
    month: Number(simulationRow.current_month ?? 1) || 1
  };
}
async function findStateBudgetInSimulation(simulationId, stateId) {
  const [stateRow] = await all(
    `
      SELECT id, simulation_id, name, starting_budget
      FROM simulation_states
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, stateId]
  );

  return stateRow ?? null;
}
async function findMarketWeaponInSimulation(simulationId, marketWeaponId) {
  const [marketWeaponRow] = await all(
    `
      SELECT id, name, category, attack, defense, health, price
      FROM simulation_market_weapons
      WHERE simulation_id = ? AND id = ? AND is_withdrawn = 0;
    `,
    [simulationId, marketWeaponId]
  );

  return marketWeaponRow ?? null;
}
async function findArmyWeaponStackRow(simulationId, armyId, stackId) {
  const [stackRow] = await all(
    `
      SELECT ${ARMY_WEAPON_STACK_COLUMNS}
      FROM simulation_army_weapon_stacks
      WHERE simulation_id = ? AND army_id = ? AND id = ?;
    `,
    [simulationId, armyId, stackId]
  );

  return stackRow ?? null;
}
export {
  ARMY_WEAPON_STACK_COLUMNS,
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  findArmyDefaultGroupId,
  findArmyRow,
  findArmyWeaponStackRow,
  findMarketWeaponInSimulation,
  findStateBudgetInSimulation,
  findSimulationCurrentDate,
  findSimulationCurrentYear,
  listArmyGroupRows,
  listArmyWeaponStackRows
};

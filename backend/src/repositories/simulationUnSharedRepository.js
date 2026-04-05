import { all } from '../config/database.js';

const MARKET_CATEGORY_VALUES = ['armored_vehicles', 'artillery', 'tanks', 'pvo', 'helicopters', 'aircraft'];
const UN_CONDITION_VALUES = ['army_points_max', 'category_quantity_max', 'territory_max'];

function normalizeBlockedCategories(rawCategories) {
  if (!Array.isArray(rawCategories)) {
    return [];
  }

  const normalizedSet = new Set();

  for (const categoryValue of rawCategories) {
    const normalizedCategoryValue = String(categoryValue ?? '').trim();

    if (!MARKET_CATEGORY_VALUES.includes(normalizedCategoryValue)) {
      continue;
    }

    normalizedSet.add(normalizedCategoryValue);
  }

  return [...normalizedSet];
}

function parseBlockedCategories(rawJson) {
  if (typeof rawJson !== 'string' || rawJson.trim() === '') {
    return [];
  }

  try {
    const parsedValue = JSON.parse(rawJson);
    return normalizeBlockedCategories(parsedValue);
  } catch (_error) {
    return [];
  }
}

function stringifyBlockedCategories(categories) {
  return JSON.stringify(normalizeBlockedCategories(categories));
}

function resolveMajorityThreshold(memberCount) {
  const normalizedMemberCount = Number(memberCount);
  const safeMemberCount = Number.isInteger(normalizedMemberCount) && normalizedMemberCount > 0 ? normalizedMemberCount : 1;
  return Math.floor(safeMemberCount / 2) + 1;
}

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

async function findSimulationTimeline(simulationId) {
  const [timelineRow] = await all(
    `
      SELECT
        id,
        COALESCE(current_year, start_year) AS current_year,
        CASE
          WHEN current_month IS NULL OR current_month < 1 OR current_month > 12 THEN 1
          ELSE current_month
        END AS current_month
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  return timelineRow ?? null;
}

async function getUnOrganizationInSimulation(simulationId) {
  const [organizationRow] = await all(
    `
      SELECT
        suo.simulation_id,
        suo.un_state_id,
        suo.treasury_budget,
        suo.next_resolution_number,
        un_state.name AS un_state_name
      FROM simulation_un_organizations suo
      INNER JOIN simulation_states un_state
        ON un_state.id = suo.un_state_id
      WHERE suo.simulation_id = ?;
    `,
    [simulationId]
  );

  if (!organizationRow) {
    throw new Error('UN organizacija nije dostupna u ovoj simulaciji.');
  }

  return organizationRow;
}

async function getStateInSimulation(simulationId, stateId, options = { allowUnEntity: false }) {
  const [stateRow] = await all(
    `
      SELECT
        id,
        simulation_id,
        name,
        starting_budget,
        territories,
        is_confederation,
        is_un_entity
      FROM simulation_states
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, stateId]
  );

  if (!stateRow) {
    return null;
  }

  if (!options.allowUnEntity && Number(stateRow.is_un_entity ?? 0) === 1) {
    return null;
  }

  return stateRow;
}

async function listStandardStateRows(simulationId) {
  return all(
    `
      SELECT id, name, starting_budget, territories, is_confederation, is_un_entity
      FROM simulation_states
      WHERE simulation_id = ? AND is_un_entity = 0
      ORDER BY name COLLATE NOCASE ASC;
    `,
    [simulationId]
  );
}

async function listActiveUnMembershipRows(simulationId) {
  return all(
    `
      SELECT
        sum.id,
        sum.state_id,
        sum.joined_year,
        sum.joined_month,
        member_state.name AS state_name,
        member_state.is_confederation AS is_confederation
      FROM simulation_un_memberships sum
      INNER JOIN simulation_states member_state
        ON member_state.id = sum.state_id
      WHERE sum.simulation_id = ?
      ORDER BY member_state.name COLLATE NOCASE ASC;
    `,
    [simulationId]
  );
}

function normalizeVoteValue(vote) {
  if (vote !== 'yes' && vote !== 'no') {
    throw new Error('Glas mora biti "yes" ili "no".');
  }

  return vote;
}

function normalizeConditionType(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  if (!UN_CONDITION_VALUES.includes(value)) {
    throw new Error('Tip uslova rezolucije nije podrzan.');
  }

  return value;
}

export {
  MARKET_CATEGORY_VALUES,
  ensureSimulationExists,
  findSimulationTimeline,
  getStateInSimulation,
  getUnOrganizationInSimulation,
  listActiveUnMembershipRows,
  listStandardStateRows,
  normalizeBlockedCategories,
  normalizeConditionType,
  normalizeVoteValue,
  parseBlockedCategories,
  resolveMajorityThreshold,
  stringifyBlockedCategories
};

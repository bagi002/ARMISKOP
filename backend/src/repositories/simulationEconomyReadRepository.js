import { all } from '../config/database.js';
import { budgetPotsColumn, parseBudgetPots } from '../models/stateBudgetPotsModel.js';

async function findSimulationEconomyHeader(simulationId) {
  const [row] = await all(
    `
      SELECT s.id, s.name, s.turn_number, s.current_year, s.current_month,
        EXISTS (SELECT 1 FROM simulation_maps m WHERE m.simulation_id = s.id) AS has_map
      FROM simulations s
      WHERE s.id = ?;
    `,
    [simulationId]
  );
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    turnNumber: Number(row.turn_number),
    currentYear: Number(row.current_year),
    currentMonth: Number(row.current_month),
    hasMap: Number(row.has_map) === 1
  };
}

async function listEconomyStates(simulationId) {
  const rows = await all(
    `
      SELECT id, name, color, starting_budget, territories, ${budgetPotsColumn('simulation_states.id')}
      FROM simulation_states
      WHERE simulation_id = ? AND is_confederation = 0 AND is_un_entity = 0 AND absorbed_into_state_id IS NULL
      ORDER BY id ASC;
    `,
    [simulationId]
  );
  return rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    color: row.color,
    budget: Number(row.starting_budget),
    budgetPots: parseBudgetPots(row.budget_pots),
    territoryKm2: Number(row.territories)
  }));
}

// Drzava za stranicu drzave; konfederacija dobija clanice, clanica svoju konfederaciju.
async function findEconomyState(simulationId, stateId) {
  const [row] = await all(
    `
      SELECT s.id, s.name, s.color, s.starting_budget, s.territories, s.is_confederation, s.is_un_entity,
        s.confederation_capital_city_id, ${budgetPotsColumn('s.id')},
        parent.id AS confederation_id, parent.name AS confederation_name
      FROM simulation_states s
      LEFT JOIN simulation_confederation_members link ON link.member_state_id = s.id
      LEFT JOIN simulation_states parent ON parent.id = link.confederation_state_id
      WHERE s.simulation_id = ? AND s.id = ? AND s.absorbed_into_state_id IS NULL;
    `,
    [simulationId, stateId]
  );
  if (!row) return null;
  const members = await all(
    `
      SELECT m.id, m.name, m.color FROM simulation_confederation_members link
      INNER JOIN simulation_states m ON m.id = link.member_state_id
      WHERE link.confederation_state_id = ? ORDER BY m.name ASC;
    `,
    [stateId]
  );
  return {
    id: Number(row.id),
    name: row.name,
    color: row.color,
    budget: Number(row.starting_budget),
    budgetPots: parseBudgetPots(row.budget_pots),
    territoryKm2: Number(row.territories),
    isConfederation: Number(row.is_confederation) === 1,
    isUnEntity: Number(row.is_un_entity) === 1,
    confederationCapitalCityId: row.confederation_capital_city_id ? Number(row.confederation_capital_city_id) : null,
    confederation: row.confederation_id ? { id: Number(row.confederation_id), name: row.confederation_name } : null,
    members: members.map((member) => ({ id: Number(member.id), name: member.name, color: member.color }))
  };
}

async function findLastEconomyTurn(simulationId) {
  const [row] = await all(
    'SELECT * FROM simulation_economy_turns WHERE simulation_id = ? ORDER BY turn_number DESC LIMIT 1;',
    [simulationId]
  );
  if (!row) return null;
  return {
    turnNumber: Number(row.turn_number),
    populationBefore: Number(row.population_before),
    births: Number(row.births),
    deaths: Number(row.deaths),
    birthRatePercent: Number(row.birth_rate) * 100,
    taxIncome: Number(row.tax_income),
    factoryIncome: Number(row.factory_income),
    migrants: Number(row.migrants ?? 0)
  };
}

async function listStateNamesById(simulationId) {
  const rows = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
  return new Map(rows.map((row) => [Number(row.id), row.name]));
}

export { findEconomyState, findLastEconomyTurn, findSimulationEconomyHeader, listEconomyStates, listStateNamesById };

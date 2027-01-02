import { armyPointsSql } from '../../../shared/weapons/weaponPoints.js';
import { all, run } from '../config/database.js';
import { buildArmySnapshots, buildStateSnapshots } from '../models/simulationStatisticsModel.js';
import { loadStateKnowledge } from '../services/education/knowledgeIndexService.js';
import { recordRelationSnapshot } from './diplomacy/relationHistoryRepository.js';
import { recordStateNationalitySnapshot } from './simulationNationalityStatisticsRepository.js';
import { loadStateStatisticsExtras, loadTechnologyLevelSums } from './simulationStatisticsExtrasRepository.js';

async function findSimulationTurn(simulationId) {
  const [row] = await all(
    'SELECT turn_number, COALESCE(current_year, start_year) AS year, COALESCE(current_month, 1) AS month FROM simulations WHERE id = ?;',
    [simulationId]
  );
  return row ? { turnNumber: Number(row.turn_number), year: Number(row.year), month: Number(row.month) } : null;
}

async function loadCurrentSnapshots(simulationId) {
  const stateRows = await all(
    `SELECT id, is_confederation, starting_budget, territories FROM simulation_states
     WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  const populationRows = await all(
    'SELECT state_id, SUM(population) AS population FROM simulation_cities WHERE simulation_id = ? GROUP BY state_id;',
    [simulationId]
  );
  const armyRows = await all('SELECT id, state_id FROM simulation_armies WHERE simulation_id = ?;', [simulationId]);
  const weaponRows = await all(
    `SELECT army_id, category, SUM(quantity) AS quantity, SUM(${armyPointsSql()} * quantity) AS points
     FROM simulation_army_weapon_stacks WHERE simulation_id = ? GROUP BY army_id, category;`,
    [simulationId]
  );
  const membershipRows = await all(
    'SELECT confederation_state_id, member_state_id FROM simulation_confederation_members WHERE simulation_id = ?;',
    [simulationId]
  );
  const armies = buildArmySnapshots(armyRows, weaponRows);
  return { armies, states: buildStateSnapshots(stateRows, populationRows, armies, membershipRows) };
}

// Upisuje (ili prepisuje) zavrsno stanje trenutnog poteza; poziva se neposredno pre obracuna sledeceg poteza.
async function recordTurnSnapshot(simulationId) {
  const turn = await findSimulationTurn(simulationId);
  if (!turn) return;
  const { states, armies } = await loadCurrentSnapshots(simulationId);
  const { byState: knowledge } = await loadStateKnowledge(simulationId);
  const extras = await loadStateStatisticsExtras(simulationId);
  const technologyLevels = await loadTechnologyLevelSums(simulationId, states.map((state) => state.stateId));
  for (const state of states) {
    const extra = extras.get(state.stateId) ?? {};
    await run(
      `INSERT OR REPLACE INTO simulation_state_turn_stats
        (simulation_id, state_id, turn_number, year, month, territory, population, budget, army_points, category_stats, knowledge_index,
         unemployment_percent, factory_count, university_count, infrastructure_avg, soldiers, technology_levels,
         development_company_count, science_center_count, engineer_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [simulationId, state.stateId, turn.turnNumber, turn.year, turn.month, state.territory, state.population,
        state.budget, state.armyPoints, JSON.stringify(state.categories), knowledge.get(state.stateId)?.index ?? 0,
        extra.unemploymentPercent ?? null, extra.factoryCount ?? null, extra.universityCount ?? null,
        extra.infrastructureAvg ?? null, extra.soldiers ?? null, technologyLevels.get(state.stateId) ?? 0,
        extra.developmentCompanyCount ?? null, extra.scienceCenterCount ?? null, extra.engineerCount ?? null]
    );
  }
  for (const army of armies) {
    await run(
      `INSERT OR REPLACE INTO simulation_army_turn_stats
        (simulation_id, army_id, turn_number, year, month, points, category_stats)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [simulationId, army.armyId, turn.turnNumber, turn.year, turn.month, army.points, JSON.stringify(army.categories)]
    );
  }
  await recordStateNationalitySnapshot(simulationId, turn.turnNumber);
  await recordRelationSnapshot(simulationId, turn.turnNumber);
}

// Bruto prihod i BDP (REQ-SW-1508) ostvareni obracunom poteza upisuju se u snimak tog (upravo zavrsenog) poteza.
async function recordTurnIncome(simulationId, turnNumber, incomesByState) {
  for (const [stateId, income] of incomesByState) {
    await run(
      'UPDATE simulation_state_turn_stats SET income = ?, gdp = ? WHERE simulation_id = ? AND state_id = ? AND turn_number = ?;',
      [income.grossIncome, income.gdp, simulationId, stateId, turnNumber]
    );
  }
}

// beforeTurn: vracaju se samo snimci poteza pre njega (zavrseni potezi). BDP drzave je njen prihod; BDP konfederacije ne moze da se izvede iz njenog prihoda.
async function listStateTurnStats(simulationId, beforeTurn) {
  return all(
    `SELECT t.*, CASE WHEN s.is_confederation = 1 THEN t.gdp ELSE COALESCE(t.gdp, t.income) END AS gdp, s.name AS state_name, s.color AS state_color, s.is_confederation
     FROM simulation_state_turn_stats t INNER JOIN simulation_states s ON s.id = t.state_id
     WHERE t.simulation_id = ? AND t.turn_number < ? ORDER BY t.turn_number ASC, s.name ASC;`,
    [simulationId, beforeTurn]
  );
}

async function listArmyTurnStats(simulationId, beforeTurn) {
  return all(
    `SELECT t.*, a.name AS army_name, a.state_id, s.name AS state_name, s.color AS state_color
     FROM simulation_army_turn_stats t
     INNER JOIN simulation_armies a ON a.id = t.army_id
     INNER JOIN simulation_states s ON s.id = a.state_id
     WHERE t.simulation_id = ? AND t.turn_number < ? ORDER BY t.turn_number ASC, a.name ASC;`,
    [simulationId, beforeTurn]
  );
}

export {
  findSimulationTurn,
  listArmyTurnStats,
  listStateTurnStats,
  loadCurrentSnapshots,
  recordTurnIncome,
  recordTurnSnapshot
};

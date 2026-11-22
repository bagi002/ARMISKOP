import { all } from '../../config/database.js';
import {
  buildMemberStrengthContext,
  computeMemberStrengthBreakdown
} from '../../../../shared/confederation/memberStrengthPolicy.js';
import { armySoldiersSql } from '../simulationArmySoldiersSql.js';
import { loadStateEconomySnapshots } from '../simulationStateIncomeRepository.js';

// Snaga clanice za odluke KF (REQ-SW-671, REQ-SW-685): stanovnistvo, vojnici, prihod po potezu,
// teritorija, BDP po stanovniku i univerziteti, samo prema ostalim clanicama KF.

const placeholders = (ids) => ids.map(() => '?').join(',');

async function sumByState(sql, simulationId, ids) {
  if (!ids.length) return new Map();
  const rows = await all(sql, [simulationId, ...ids]);
  return new Map(rows.map((row) => [Number(row.state_id), Number(row.total)]));
}

async function loadMemberMetrics(simulationId, ids) {
  const inIds = placeholders(ids);
  const population = await sumByState(
    `SELECT state_id, COALESCE(SUM(population), 0) AS total FROM simulation_cities
      WHERE simulation_id = ? AND state_id IN (${inIds}) GROUP BY state_id;`,
    simulationId, ids
  );
  const soldiers = await sumByState(
    `SELECT a.state_id, COALESCE(SUM((${armySoldiersSql('a.id')})), 0) AS total FROM simulation_armies a
      WHERE a.simulation_id = ? AND a.state_id IN (${inIds}) GROUP BY a.state_id;`,
    simulationId, ids
  );
  const territory = await sumByState(
    `SELECT id AS state_id, COALESCE(territories, 0) AS total FROM simulation_states
      WHERE simulation_id = ? AND id IN (${inIds});`,
    simulationId, ids
  );
  const universities = await sumByState(
    `SELECT c.state_id, COUNT(*) AS total FROM simulation_universities u
      INNER JOIN simulation_cities c ON c.id = u.city_id
      WHERE u.simulation_id = ? AND c.state_id IN (${inIds}) GROUP BY c.state_id;`,
    simulationId, ids
  );
  const economy = ids.length ? await loadStateEconomySnapshots(simulationId) : new Map();
  return new Map(ids.map((id) => [id, {
    population: population.get(id) ?? 0,
    soldiers: soldiers.get(id) ?? 0,
    turnIncome: economy.get(id)?.turnIncome ?? 0,
    territory: territory.get(id) ?? 0,
    gdpPerCapita: economy.get(id)?.gdpPerCapita ?? 0,
    universities: universities.get(id) ?? 0
  }]));
}

// Map memberId -> { strength 0..100, factors: [{ key, label, weight, ratio }] }.
async function loadMemberStrengthBreakdowns(simulationId, confederationStateId) {
  const members = await all(
    'SELECT member_state_id FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ?;',
    [simulationId, confederationStateId]
  );
  const ids = members.map((row) => Number(row.member_state_id));
  const metrics = await loadMemberMetrics(simulationId, ids);
  const context = buildMemberStrengthContext([...metrics.values()]);
  return new Map(ids.map((id) => [id, computeMemberStrengthBreakdown(metrics.get(id), context)]));
}

// Map memberId -> snaga 0..100.
async function loadMemberStrengths(simulationId, confederationStateId) {
  const breakdowns = await loadMemberStrengthBreakdowns(simulationId, confederationStateId);
  return new Map([...breakdowns].map(([id, entry]) => [id, entry.strength]));
}

export { loadMemberStrengthBreakdowns, loadMemberStrengths };

import { armyPointsSql } from '../../../shared/weapons/weaponPoints.js';
import { all } from '../config/database.js';
import { loadConfederationMembers } from './confederationMembershipRepository.js';
import { effectiveTerritoryKm2Sql } from '../models/stateTerritoryModel.js';

function createEmptyMemberMetrics(stateRow = null) {
  return {
    stateId: stateRow ? Number(stateRow.id) : null,
    stateName: stateRow?.name ?? '',
    isConfederation: Number(stateRow?.is_confederation ?? 0) === 1,
    budget: Number(stateRow?.starting_budget ?? 0),
    territory: Number(stateRow?.territories ?? 0),
    armyPoints: 0,
    categoryQuantities: new Map()
  };
}

function addWeapons(metrics, { points, categoryQuantities }) {
  metrics.armyPoints += points;
  categoryQuantities.forEach((quantity, category) => {
    metrics.categoryQuantities.set(category, (metrics.categoryQuantities.get(category) ?? 0) + quantity);
  });
}

// Metrike koje UN koristi za uslove rezolucija: teritorija, ukupni poeni
// vojski drzave i broj komada naoruzanja po kategoriji. Konfederaciji se racunaju i vojske clanica (REQ-011, REQ-SW-1520).
async function loadUnMemberMetrics(simulationId, stateId = null) {
  const stateRows = await all(
    `
      SELECT id, name, is_confederation, starting_budget, ${effectiveTerritoryKm2Sql('simulation_states')} AS territories
      FROM simulation_states
      WHERE simulation_id = ?
        AND (? IS NULL OR id = ?) AND absorbed_into_state_id IS NULL;
    `,
    [simulationId, stateId, stateId]
  );
  const weaponRows = await all(
    `
      SELECT
        sa.state_id,
        aws.category,
        COALESCE(SUM(aws.quantity), 0) AS quantity,
        COALESCE(SUM(${armyPointsSql('aws.')} * aws.quantity), 0) AS points
      FROM simulation_armies sa
      INNER JOIN simulation_army_weapon_stacks aws
        ON aws.simulation_id = sa.simulation_id
        AND aws.army_id = sa.id
      WHERE sa.simulation_id = ?
        AND (? IS NULL OR sa.state_id = ?
          OR sa.state_id IN (SELECT member_state_id FROM simulation_confederation_members WHERE confederation_state_id = ?))
      GROUP BY sa.state_id, aws.category;
    `,
    [simulationId, stateId, stateId, stateId]
  );
  const metricsByStateId = new Map(stateRows.map((stateRow) => [Number(stateRow.id), createEmptyMemberMetrics(stateRow)]));

  const armies = new Map();
  weaponRows.filter((row) => row.category).forEach((row) => {
    const army = armies.get(Number(row.state_id)) ?? { points: 0, categoryQuantities: new Map() };
    army.points += Number(row.points ?? 0);
    army.categoryQuantities.set(row.category, Number(row.quantity ?? 0));
    armies.set(Number(row.state_id), army);
  });
  const membersOf = await loadConfederationMembers(simulationId);
  metricsByStateId.forEach((metrics, id) => {
    [id, ...(membersOf.get(id) ?? [])].filter((ownerId) => armies.has(ownerId)).forEach((ownerId) => addWeapons(metrics, armies.get(ownerId)));
  });

  return metricsByStateId;
}

async function loadUnMemberMetricsForState(simulationId, stateId) {
  const metricsByStateId = await loadUnMemberMetrics(simulationId, stateId);
  return metricsByStateId.get(Number(stateId)) ?? createEmptyMemberMetrics();
}

function resolveMetricValueForCondition(metrics, conditionType, conditionCategory) {
  if (conditionType === 'territory_max') {
    return metrics.territory;
  }

  if (conditionType === 'army_points_max') {
    return metrics.armyPoints;
  }

  if (conditionType === 'category_quantity_max') {
    return metrics.categoryQuantities.get(String(conditionCategory ?? '').trim()) ?? 0;
  }

  return null;
}

export {
  createEmptyMemberMetrics,
  loadUnMemberMetrics,
  loadUnMemberMetricsForState,
  resolveMetricValueForCondition
};

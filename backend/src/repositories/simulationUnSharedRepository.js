import { listStatesBlockedFromUn } from './un/unTerritorialStandingRepository.js';
import { all, run } from '../config/database.js';
import { effectiveTerritoryKm2Sql } from '../models/stateTerritoryModel.js';
import { MARKET_CATEGORY_VALUES, normalizeVoteValue, resolveMajorityThreshold } from './simulationUnRuleValues.js';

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
      WHERE simulation_id = ? AND id = ? AND absorbed_into_state_id IS NULL;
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
      WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL
      ORDER BY name COLLATE NOCASE ASC;
    `,
    [simulationId]
  );
}

async function listActiveUnMembershipRows(simulationId) {
  const rows = await all(
    `
      SELECT
        sum.id,
        sum.state_id,
        sum.joined_year,
        sum.joined_month,
        member_state.name AS state_name,
        member_state.is_confederation AS is_confederation,
        member_state.starting_budget AS state_budget,
        ${effectiveTerritoryKm2Sql('member_state')} AS state_territories
      FROM simulation_un_memberships sum
      INNER JOIN simulation_states member_state
        ON member_state.id = sum.state_id
      WHERE sum.simulation_id = ?
      ORDER BY member_state.name COLLATE NOCASE ASC;
    `,
    [simulationId]
  );
  const blocked = await listStatesBlockedFromUn(simulationId);
  return rows.filter((row) => !blocked.has(Number(row.state_id)));
}

async function findActiveUnMembership(simulationId, stateId) {
  const [membershipRow] = await all(
    `
      SELECT id, state_id, joined_year, joined_month
      FROM simulation_un_memberships
      WHERE simulation_id = ? AND state_id = ?;
    `,
    [simulationId, stateId]
  );

  if (!membershipRow || (await listStatesBlockedFromUn(simulationId)).has(Number(stateId))) return null;
  return membershipRow;
}

async function ensureActiveUnMember(simulationId, stateId, errorMessage) {
  const membershipRow = await findActiveUnMembership(simulationId, stateId);

  if (!membershipRow) {
    throw new Error(errorMessage);
  }

  return membershipRow;
}

async function logUnMembershipEvent(simulationId, stateId, eventType, timelineRow) {
  await run(
    `
      INSERT INTO simulation_un_membership_events (
        simulation_id,
        state_id,
        event_type,
        event_year,
        event_month
      )
      VALUES (?, ?, ?, ?, ?);
    `,
    [
      simulationId,
      stateId,
      eventType,
      timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year),
      timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month)
    ]
  );
}

export {
  MARKET_CATEGORY_VALUES,
  ensureActiveUnMember,
  ensureSimulationExists,
  findActiveUnMembership,
  findSimulationTimeline,
  getStateInSimulation,
  getUnOrganizationInSimulation,
  listActiveUnMembershipRows,
  listStandardStateRows,
  logUnMembershipEvent,
  normalizeVoteValue,
  resolveMajorityThreshold
};

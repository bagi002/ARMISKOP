import { applyStateNameScheduleTurn } from '../services/stateNames/stateNameScheduleService.js';
import { all, run } from '../config/database.js';

import { uprisingAccessionBlock } from './confederation/uprisingConfederationRepository.js';
import { withTechnologyTransfer } from './science/technologyOwnershipRepository.js';

function createInClausePlaceholders(values) {
  return values.map(() => '?').join(', ');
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
    throw new Error('Simulacija nije pronađena.');
  }
}

async function getStateInSimulation(simulationId, stateId) {
  const [stateRow] = await all(
    `
      SELECT id, simulation_id, name, starting_budget, territories, is_confederation, color
      FROM simulation_states
      WHERE simulation_id = ? AND id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;
    `,
    [simulationId, stateId]
  );

  return stateRow ?? null;
}

async function getStateDeletionSnapshot(simulationId, stateId) {
  const [stateRow] = await all(
    `
      SELECT
        ss.id,
        ss.name,
        COALESCE((
          SELECT COUNT(*)
          FROM simulation_armies sa
          WHERE sa.simulation_id = ss.simulation_id
            AND sa.state_id = ss.id
        ), 0) AS army_count,
        CASE
          WHEN ss.is_confederation = 1 THEN
            COALESCE(ss.territories, 0) + COALESCE((
              SELECT SUM(member_state.territories)
              FROM simulation_confederation_members scm
              INNER JOIN simulation_states AS member_state
                ON member_state.id = scm.member_state_id
              WHERE scm.simulation_id = ss.simulation_id
                AND scm.confederation_state_id = ss.id
            ), 0)
          ELSE COALESCE(ss.territories, 0)
        END AS total_territories
      FROM simulation_states ss
      WHERE ss.simulation_id = ? AND ss.id = ? AND ss.is_un_entity = 0 AND ss.absorbed_into_state_id IS NULL;
    `,
    [simulationId, stateId]
  );

  return stateRow ?? null;
}

async function validateConfederationMembers(simulationId, confederationStateId, memberBudgets) {
  if (memberBudgets.length === 0) {
    return;
  }

  const memberStateIds = memberBudgets.map((entry) => entry.stateId);
  const uniqueMemberStateIds = new Set(memberStateIds);

  if (uniqueMemberStateIds.size !== memberStateIds.length) {
    throw new Error('Ista država je više puta izabrana kao članica konfederacije.');
  }

  if (uniqueMemberStateIds.has(confederationStateId)) {
    throw new Error('Konfederacija ne može biti članica same sebe.');
  }

  const memberIds = [...uniqueMemberStateIds];
  const inClause = createInClausePlaceholders(memberIds);
  const memberRows = await all(
    `
      SELECT id, name, is_confederation
      FROM simulation_states
      WHERE simulation_id = ? AND id IN (${inClause}) AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;
    `,
    [simulationId, ...memberIds]
  );

  if (memberRows.length !== memberIds.length) {
    throw new Error('Jedna ili više izabranih članica ne pripadaju ovoj simulaciji.');
  }

  const confederationMember = memberRows.find((memberRow) => Boolean(Number(memberRow.is_confederation)));

  if (confederationMember) {
    throw new Error(`Država "${confederationMember.name}" je konfederacija i ne može biti članica.`);
  }

  const occupiedRows = await all(
    `
      SELECT scm.member_state_id, confederation_state.name AS confederation_name
      FROM simulation_confederation_members scm
      INNER JOIN simulation_states AS confederation_state
        ON confederation_state.id = scm.confederation_state_id
      WHERE scm.simulation_id = ?
        AND scm.member_state_id IN (${inClause})
        AND scm.confederation_state_id != ?;
    `,
    [simulationId, ...memberIds, confederationStateId]
  );

  if (occupiedRows.length > 0) {
    const memberById = new Map(memberRows.map((memberRow) => [memberRow.id, memberRow]));
    const occupied = occupiedRows[0];
    const occupiedMemberName = memberById.get(occupied.member_state_id)?.name ?? `#${occupied.member_state_id}`;

    throw new Error(`Država "${occupiedMemberName}" je već članica konfederacije "${occupied.confederation_name}".`);
  }
}

function replaceConfederationMembers(simulationId, confederationStateId, memberBudgets) {
  return withTechnologyTransfer(simulationId, () => writeConfederationMembers(simulationId, confederationStateId, memberBudgets));
}

async function writeConfederationMembers(simulationId, confederationStateId, memberBudgets) {
  await validateConfederationMembers(simulationId, confederationStateId, memberBudgets);
  const currentMembers = new Set((await all(
    'SELECT member_state_id FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ?;',
    [simulationId, confederationStateId]
  )).map(({ member_state_id }) => Number(member_state_id)));
  for (const member of memberBudgets) {
    if (currentMembers.has(member.stateId)) continue;
    const block = await uprisingAccessionBlock(simulationId, confederationStateId, member.stateId);
    if (block) throw new Error(block);
  }

  await run(
    `
      DELETE FROM simulation_confederation_members
      WHERE simulation_id = ? AND confederation_state_id = ?;
    `,
    [simulationId, confederationStateId]
  );

  for (const member of memberBudgets) {
    await run(
      `
        INSERT INTO simulation_confederation_members (
          simulation_id,
          confederation_state_id,
          member_state_id,
          contribution_percent
        )
        VALUES (?, ?, ?, ?);
      `,
      [simulationId, confederationStateId, member.stateId, member.contributionPercent]
    );
    await applyStateNameScheduleTurn(simulationId, member.stateId);
  }

  if (memberBudgets.length === 1) {
    const { scheduleConfederationCollapseIfSingleton } = await import(
      '../services/confederation/confederationCollapseService.js'
    );
    await scheduleConfederationCollapseIfSingleton(simulationId, confederationStateId);
  }
}

export { ensureSimulationExists, getStateDeletionSnapshot, getStateInSimulation, replaceConfederationMembers };

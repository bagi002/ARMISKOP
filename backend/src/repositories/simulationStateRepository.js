import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';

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
    throw new Error('Simulacija nije pronadjena.');
  }
}

async function getStateInSimulation(simulationId, stateId) {
  const [stateRow] = await all(
    `
      SELECT id, simulation_id, name, is_confederation
      FROM simulation_states
      WHERE simulation_id = ? AND id = ?;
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
    throw new Error('Ista drzava je vise puta izabrana kao clanica konfederacije.');
  }

  if (uniqueMemberStateIds.has(confederationStateId)) {
    throw new Error('Konfederacija ne moze biti clanica same sebe.');
  }

  const memberIds = [...uniqueMemberStateIds];
  const inClause = createInClausePlaceholders(memberIds);

  const memberRows = await all(
    `
      SELECT id, name, is_confederation
      FROM simulation_states
      WHERE simulation_id = ? AND id IN (${inClause});
    `,
    [simulationId, ...memberIds]
  );

  if (memberRows.length !== memberIds.length) {
    throw new Error('Jedna ili vise izabranih clanica ne pripadaju ovoj simulaciji.');
  }

  const confederationMember = memberRows.find((memberRow) => Boolean(Number(memberRow.is_confederation)));

  if (confederationMember) {
    throw new Error(`Drzava "${confederationMember.name}" je konfederacija i ne moze biti clanica.`);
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

    throw new Error(`Drzava "${occupiedMemberName}" je vec clanica konfederacije "${occupied.confederation_name}".`);
  }
}

async function replaceConfederationMembers(simulationId, confederationStateId, memberBudgets) {
  await validateConfederationMembers(simulationId, confederationStateId, memberBudgets);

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
  }
}

async function createSimulationState(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  await run('BEGIN TRANSACTION;');

  try {
    const isConfederation = payload.type === 'confederation' ? 1 : 0;

    const insertResult = await run(
      `
        INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation)
        VALUES (?, ?, 0, 0, ?);
      `,
      [simulationId, payload.name, isConfederation]
    );

    if (payload.type === 'confederation') {
      await replaceConfederationMembers(simulationId, insertResult.lastID, payload.memberBudgets);
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

async function updateSimulationState(simulationId, stateId, payload) {
  await ensureSimulationExists(simulationId);
  await run('BEGIN TRANSACTION;');

  try {
    const stateRow = await getStateInSimulation(simulationId, stateId);

    if (!stateRow) {
      throw new Error('Drzava nije pronadjena u ovoj simulaciji.');
    }

    await run(
      `
        UPDATE simulation_states
        SET name = ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [payload.name, simulationId, stateId]
    );

    const isConfederation = Boolean(Number(stateRow.is_confederation));

    if (isConfederation) {
      await replaceConfederationMembers(simulationId, stateId, payload.memberBudgets);
    } else if (payload.memberBudgets.length > 0) {
      throw new Error('Obicna drzava ne moze imati clanice konfederacije.');
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { createSimulationState, updateSimulationState };

import { all, run } from '../config/database.js';

async function ensureStateCanBecomeConfederation(simulationId, stateId) {
  const [membershipRow] = await all(
    `
      SELECT confederation_state.name AS confederation_name
      FROM simulation_confederation_members scm
      INNER JOIN simulation_states AS confederation_state
        ON confederation_state.id = scm.confederation_state_id
      WHERE scm.simulation_id = ? AND scm.member_state_id = ?;
    `,
    [simulationId, stateId]
  );

  if (membershipRow) {
    throw new Error(
      `Drzava je vec clanica konfederacije "${membershipRow.confederation_name}" i ne moze postati konfederacija.`
    );
  }
}

async function insertConfederationMembership(simulationId, confederationStateId, memberStateId, contributionPercent) {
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
    [simulationId, confederationStateId, memberStateId, contributionPercent]
  );
}

async function insertGeneratedConfederationMemberStates(simulationId, confederationStateId, memberStates) {
  const memberIds = [];
  for (const memberState of memberStates) {
    const insertResult = await run(
      `
        INSERT INTO simulation_states (
          simulation_id,
          name,
          starting_budget,
          territories,
          is_confederation,
          color
        )
        VALUES (?, ?, ?, ?, 0, ?);
      `,
      [simulationId, memberState.name, memberState.startingBudgetEur, memberState.territoryKm2, memberState.color ?? null]
    );
    memberIds.push(Number(insertResult.lastID));

    await insertConfederationMembership(
      simulationId,
      confederationStateId,
      insertResult.lastID,
      memberState.contributionPercent
    );
  }
  return memberIds;
}

export { ensureStateCanBecomeConfederation, insertGeneratedConfederationMemberStates };

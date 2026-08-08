async function ensureUnSeedData(run, all) {
  const simulationRows = await all(`
    SELECT id
    FROM simulations
    ORDER BY id ASC;
  `);

  for (const simulationRow of simulationRows) {
    const simulationId = Number(simulationRow.id);
    const [existingUnStateRow] = await all(
      `
        SELECT id, starting_budget
        FROM simulation_states
        WHERE simulation_id = ? AND is_un_entity = 1
        ORDER BY id ASC
        LIMIT 1;
      `,
      [simulationId]
    );

    let unStateId = existingUnStateRow ? Number(existingUnStateRow.id) : null;

    if (!unStateId) {
      const insertUnStateResult = await run(
        `
          INSERT INTO simulation_states (
            simulation_id,
            name,
            starting_budget,
            territories,
            is_confederation,
            is_un_entity
          )
          VALUES (?, 'UN', 0, 0, 0, 1);
        `,
        [simulationId]
      );

      unStateId = Number(insertUnStateResult.lastID);
    }

    const [organizationRow] = await all(
      `
        SELECT simulation_id, un_state_id, treasury_budget
        FROM simulation_un_organizations
        WHERE simulation_id = ?;
      `,
      [simulationId]
    );

    if (!organizationRow) {
      await run(
        `
          INSERT INTO simulation_un_organizations (
            simulation_id,
            un_state_id,
            treasury_budget,
            next_resolution_number
          )
          VALUES (?, ?, 0, 1000);
        `,
        [simulationId, unStateId]
      );
    } else if (Number(organizationRow.un_state_id) !== unStateId) {
      await run(
        `
          UPDATE simulation_un_organizations
          SET un_state_id = ?
          WHERE simulation_id = ?;
        `,
        [unStateId, simulationId]
      );
    }

    // Budzet UN entiteta je merodavno stanje trezora (REQ-SW-042), pa se
    // evidencija trezora poravnava prema njemu, a ne obrnuto.
    await run(
      `
        UPDATE simulation_un_organizations
        SET treasury_budget = (
          SELECT MAX(starting_budget, 0)
          FROM simulation_states
          WHERE simulation_id = ? AND id = ?
        )
        WHERE simulation_id = ?;
      `,
      [simulationId, unStateId, simulationId]
    );
  }
}

export { ensureUnSeedData };

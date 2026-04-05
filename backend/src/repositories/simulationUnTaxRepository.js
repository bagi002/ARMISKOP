import { all, run } from '../config/database.js';
import { resolveUnPolicyForMemberState } from './simulationUnPolicyReadRepository.js';
import { findSimulationTimeline, getUnOrganizationInSimulation } from './simulationUnSharedRepository.js';

async function applyUnMemberTaxContributions(simulationId) {
  const organizationRow = await getUnOrganizationInSimulation(simulationId);
  const timelineRow = await findSimulationTimeline(simulationId);

  if (!timelineRow) {
    return;
  }

  const memberRows = await all(
    `
      SELECT state_id
      FROM simulation_un_memberships
      WHERE simulation_id = ?
      ORDER BY id ASC;
    `,
    [simulationId]
  );

  let totalContribution = 0;

  for (const memberRow of memberRows) {
    const stateId = Number(memberRow.state_id);
    const [stateBudgetRow] = await all(
      `
        SELECT starting_budget
        FROM simulation_states
        WHERE simulation_id = ? AND id = ?;
      `,
      [simulationId, stateId]
    );

    const currentBudget = Number(stateBudgetRow?.starting_budget ?? 0);

    if (currentBudget <= 0) {
      continue;
    }

    const memberPolicy = await resolveUnPolicyForMemberState(simulationId, stateId);
    const unTaxPercent = Number(memberPolicy.unTaxPercent ?? 0);

    if (!Number.isFinite(unTaxPercent) || unTaxPercent <= 0) {
      continue;
    }

    const taxAmount = Math.max(0, (currentBudget * unTaxPercent) / 100);

    if (taxAmount <= 0) {
      continue;
    }

    await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget - ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [taxAmount, simulationId, stateId]
    );

    await run(
      `
        INSERT INTO simulation_un_budget_transfers (
          simulation_id,
          from_state_id,
          amount,
          transfer_type,
          transfer_year,
          transfer_month
        )
        VALUES (?, ?, ?, 'tax', ?, ?);
      `,
      [simulationId, stateId, taxAmount, Number(timelineRow.current_year), Number(timelineRow.current_month)]
    );

    totalContribution += taxAmount;
  }

  if (totalContribution <= 0) {
    return;
  }

  await run(
    `
      UPDATE simulation_un_organizations
      SET treasury_budget = treasury_budget + ?
      WHERE simulation_id = ?;
    `,
    [totalContribution, simulationId]
  );

  await run(
    `
      UPDATE simulation_states
      SET starting_budget = (
        SELECT treasury_budget
        FROM simulation_un_organizations
        WHERE simulation_id = ?
      )
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, simulationId, Number(organizationRow.un_state_id)]
  );
}

export { applyUnMemberTaxContributions };

import { run } from '../config/database.js';
import { applyCreditInstallmentRepayments } from './simulationTurnCreditMutationsRepository.js';
import { applyTurnDegradationMutations } from './simulationTurnDegradationRepository.js';
import { applyUnImfLoanRepayments } from './simulationTurnUnImfLoanMutationsRepository.js';
import { applyUnMemberTaxContributions } from './simulationUnTaxRepository.js';
import { applyPeaceReparationInstallments } from './simulationPeaceReparationTurnRepository.js';
import { TERRITORY_INCOME_PER_UNIT } from '../services/territoryIncomePolicy.js';

const NEXT_TURN_MONTH_INCREMENT = 3;

async function applyTerritoryBudgetGain(simulationId) {
  await run(
    `
      UPDATE simulation_states
      SET starting_budget = starting_budget + (? * territories)
      WHERE simulation_id = ? AND is_confederation = 0 AND is_un_entity = 0;
    `,
    [TERRITORY_INCOME_PER_UNIT, simulationId]
  );
}

async function applyConfederationTurnContributions(simulationId) {
  await run(
    `
      WITH member_contributions AS (
        SELECT
          scm.member_state_id AS state_id,
          SUM((? * member_state.territories) * (scm.contribution_percent / 100.0)) AS amount
        FROM simulation_confederation_members scm
        INNER JOIN simulation_states member_state
          ON member_state.id = scm.member_state_id
          AND member_state.simulation_id = scm.simulation_id
        WHERE scm.simulation_id = ?
        GROUP BY scm.member_state_id
      )
      UPDATE simulation_states
      SET starting_budget = starting_budget - COALESCE(
        (
          SELECT amount
          FROM member_contributions
          WHERE state_id = simulation_states.id
        ),
        0
      )
      WHERE simulation_id = ?;
    `,
    [TERRITORY_INCOME_PER_UNIT, simulationId, simulationId]
  );

  await run(
    `
      WITH confederation_contributions AS (
        SELECT
          scm.confederation_state_id AS state_id,
          SUM((? * member_state.territories) * (scm.contribution_percent / 100.0)) AS amount
        FROM simulation_confederation_members scm
        INNER JOIN simulation_states member_state
          ON member_state.id = scm.member_state_id
          AND member_state.simulation_id = scm.simulation_id
        WHERE scm.simulation_id = ?
        GROUP BY scm.confederation_state_id
      )
      UPDATE simulation_states
      SET starting_budget = starting_budget + COALESCE(
        (
          SELECT amount
          FROM confederation_contributions
          WHERE state_id = simulation_states.id
        ),
        0
      )
      WHERE simulation_id = ?;
    `,
    [TERRITORY_INCOME_PER_UNIT, simulationId, simulationId]
  );
}

async function applyTurnStateBudgetMutations(simulationId) {
  await applyTerritoryBudgetGain(simulationId);
  await applyConfederationTurnContributions(simulationId);
  await applyCreditInstallmentRepayments(simulationId);
  await applyPeaceReparationInstallments(simulationId);
  await applyUnMemberTaxContributions(simulationId);
  await applyUnImfLoanRepayments(simulationId);
}

export {
  NEXT_TURN_MONTH_INCREMENT,
  applyTurnDegradationMutations,
  applyTurnStateBudgetMutations
};

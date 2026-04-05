import { run } from '../config/database.js';
import { applyCreditInstallmentRepayments } from './simulationTurnCreditMutationsRepository.js';
import { applyUnMemberTaxContributions } from './simulationUnTaxRepository.js';

const BUDGET_GAIN_PER_TERRITORY = 2;
const ARMY_STACK_TURN_DEGRADATION_FACTOR = 0.95;
const MARKET_WEAPON_TURN_DEGRADATION_FACTOR = 0.95;
const MARKET_WEAPON_TURN_PRICE_DEGRADATION_FACTOR = 0.975;
const NEXT_TURN_MONTH_INCREMENT = 3;

async function applyTerritoryBudgetGain(simulationId) {
  await run(
    `
      UPDATE simulation_states
      SET starting_budget = starting_budget + (? * territories)
      WHERE simulation_id = ? AND is_confederation = 0 AND is_un_entity = 0;
    `,
    [BUDGET_GAIN_PER_TERRITORY, simulationId]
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
    [BUDGET_GAIN_PER_TERRITORY, simulationId, simulationId]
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
    [BUDGET_GAIN_PER_TERRITORY, simulationId, simulationId]
  );
}

async function applyTurnStateBudgetMutations(simulationId) {
  await applyTerritoryBudgetGain(simulationId);
  await applyConfederationTurnContributions(simulationId);
  await applyCreditInstallmentRepayments(simulationId);
  await applyUnMemberTaxContributions(simulationId);
}

async function applyArmyStackTurnDegradation(simulationId) {
  await run(
    `
      UPDATE simulation_army_weapon_stacks
      SET
        attack = attack * ?,
        defense = defense * ?,
        health = health * ?
      WHERE simulation_id = ?;
    `,
    [
      ARMY_STACK_TURN_DEGRADATION_FACTOR,
      ARMY_STACK_TURN_DEGRADATION_FACTOR,
      ARMY_STACK_TURN_DEGRADATION_FACTOR,
      simulationId
    ]
  );
}

async function applyMarketTurnDegradation(simulationId) {
  await run(
    `
      UPDATE simulation_market_weapons
      SET
        attack = attack * ?,
        defense = defense * ?,
        health = health * ?,
        price = price * ?
      WHERE simulation_id = ? AND is_withdrawn = 0;
    `,
    [
      MARKET_WEAPON_TURN_DEGRADATION_FACTOR,
      MARKET_WEAPON_TURN_DEGRADATION_FACTOR,
      MARKET_WEAPON_TURN_DEGRADATION_FACTOR,
      MARKET_WEAPON_TURN_PRICE_DEGRADATION_FACTOR,
      simulationId
    ]
  );
}

async function applyTurnDegradationMutations(simulationId) {
  await applyArmyStackTurnDegradation(simulationId);
  await applyMarketTurnDegradation(simulationId);
}

export {
  NEXT_TURN_MONTH_INCREMENT,
  applyTurnDegradationMutations,
  applyTurnStateBudgetMutations
};

import { run } from '../config/database.js';
import { applyCreditInstallmentRepayments } from './simulationTurnCreditMutationsRepository.js';
import { applyTurnDegradationMutations } from './simulationTurnDegradationRepository.js';
import { applyUnImfLoanRepayments } from './simulationTurnUnImfLoanMutationsRepository.js';
import { applyUnMemberTaxContributions } from './simulationUnTaxRepository.js';
import { applyPeaceReparationInstallments } from './simulationPeaceReparationTurnRepository.js';
import { applyPeaceTributes } from './simulationPeaceObligationRepository.js';
import { applyUnEconomicAid } from './simulationUnMeasureEnforcementRepository.js';
import { syncSimulationCities } from './simulationCitySeedRepository.js';
import { loadStateTurnIncomes } from './simulationStateIncomeRepository.js';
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

// Clanica daje konfederaciji procenat svog bruto prihoda poteza (teritorija + porez + fabrike).
async function applyConfederationTurnContributions(simulationId, contributions) {
  for (const contribution of contributions) {
    await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE simulation_id = ? AND id = ?;', [
      contribution.amount, simulationId, contribution.memberStateId
    ]);
    await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE simulation_id = ? AND id = ?;', [
      contribution.amount, simulationId, contribution.confederationStateId
    ]);
  }
}

// Prihod gradova (porez i fabrike) knjizi applyTurnEconomyMutations na istom stanju gradova,
// pa se bruto prihod racuna pre ekonomskih promena poteza. Vraca bruto prihod po drzavi.
async function applyTurnStateBudgetMutations(simulationId) {
  await syncSimulationCities(simulationId);
  const turnIncomes = await loadStateTurnIncomes(simulationId);

  await applyTerritoryBudgetGain(simulationId);
  await applyConfederationTurnContributions(simulationId, turnIncomes.contributions);
  await applyCreditInstallmentRepayments(simulationId);
  await applyPeaceReparationInstallments(simulationId);
  await applyPeaceTributes(simulationId, turnIncomes.incomes);
  await applyUnMemberTaxContributions(simulationId, turnIncomes.incomes);
  await applyUnImfLoanRepayments(simulationId);
  await applyUnEconomicAid(simulationId);
  return turnIncomes.incomes;
}

export {
  NEXT_TURN_MONTH_INCREMENT,
  applyTurnDegradationMutations,
  applyTurnStateBudgetMutations
};

import { run } from '../config/database.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { applyCreditInstallmentRepayments } from './simulationTurnCreditMutationsRepository.js';
import { applyTurnDegradationMutations } from './simulationTurnDegradationRepository.js';
import { applyUnImfLoanRepayments } from './simulationTurnUnImfLoanMutationsRepository.js';
import { applyUnMemberTaxContributions } from './simulationUnTaxRepository.js';
import { applyPeaceReparationInstallments } from './simulationPeaceReparationTurnRepository.js';
import { applyPeaceTributes } from './simulationPeaceObligationRepository.js';
import { applyUnEconomicAid } from './simulationUnMeasureEnforcementRepository.js';
import { syncSimulationCities } from './simulationCitySeedRepository.js';
import { loadStateTurnIncomes } from './simulationStateIncomeRepository.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { loadPotBalances } from './simulationStateBudgetPotRepository.js';
import { recordStateIncome } from './simulationStateIncomeLedgerRepository.js';

const NEXT_TURN_MONTH_INCREMENT = 3;

// Prihod od priznate teritorije koju drzava drzi (REQ-SW-216), isti kao u bruto prihodu poteza.
async function applyTerritoryBudgetGain(incomes) {
  for (const entry of incomes.values()) {
    if (entry.isConfederation || entry.territoryIncome <= 0) continue;
    await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [entry.territoryIncome, entry.stateId]);
    await recordStateIncome(entry.stateId, STATE_INCOME.TERRITORY_INCOME, entry.territoryIncome);
  }
}

// Clanica daje konfederaciji procenat svog bruto prihoda poteza (teritorija + porez + fabrike).
async function applyConfederationTurnContributions(simulationId, contributions) {
  for (const contribution of contributions) {
    // Kase clanice placaju do knjizenog priliva, a ukupan budzet clanice i konfederacije se mijenjaju za stvarno placeno
    // (simulationStateBudgetPotRepository, REQ-SW-739); clanica bez kasa placa i salje cio iznos odmah.
    const hasPots = Boolean(await loadPotBalances(contribution.memberStateId));
    if (!hasPots) {
      await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE simulation_id = ? AND id = ?;', [
        contribution.amount, simulationId, contribution.memberStateId
      ]);
      await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE simulation_id = ? AND id = ?;', [
        contribution.amount, simulationId, contribution.confederationStateId
      ]);
    }
    // Uz kase se knjiga rashoda clanice i prihoda konfederacije upisuje uz svako stvarno placanje (recordStateExpense).
    await recordStateExpense(contribution.memberStateId, STATE_EXPENSE.CONFEDERATION_CONTRIBUTION, contribution.amount);
    if (!hasPots) await recordStateIncome(contribution.confederationStateId, STATE_INCOME.CONFEDERATION_CONTRIBUTION, contribution.amount);
  }
}

// Prihod gradova (porez i fabrike) knjizi applyTurnEconomyMutations na istom stanju gradova,
// pa se bruto prihod racuna pre ekonomskih promena poteza. Vraca bruto prihod po drzavi.
async function applyTurnStateBudgetMutations(simulationId) {
  await syncSimulationCities(simulationId);
  const turnIncomes = await loadStateTurnIncomes(simulationId);

  await applyTerritoryBudgetGain(turnIncomes.incomes);
  await applyConfederationTurnContributions(simulationId, turnIncomes.contributions);
  await applyCreditInstallmentRepayments(simulationId, turnIncomes.incomes);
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

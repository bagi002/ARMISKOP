import { run } from '../config/database.js';
import { resolveAidInstallment } from '../../../shared/un/unMeasureCatalog.js';
import { conflictError } from '../services/warErrors.js';
import { listActiveUnMeasures } from './simulationUnMeasureRepository.js';
import { getUnOrganizationInSimulation } from './simulationUnSharedRepository.js';
import { applyUnTreasuryDelta, readUnTreasuryBudget } from './simulationUnTreasuryRepository.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { recordStateIncome } from './simulationStateIncomeLedgerRepository.js';

function findCoveredState(measures, stateIds) {
  const wanted = new Set(stateIds.filter(Boolean).map(Number));
  for (const measure of measures) {
    const state = measure.states.find((entry) => wanted.has(entry.stateId));
    if (state) return { measure, state };
  }
  return null;
}

// Zabrana ulaska u rat: navedene drzave ne mogu pristupiti tom ratu ni na jednoj strani.
async function ensureNoUnWarEntryBan(simulationId, warId, stateIds) {
  const measures = (await listActiveUnMeasures(simulationId, 'war_neutrality'))
    .filter((measure) => measure.warId === Number(warId));
  const hit = findCoveredState(measures, stateIds);
  if (hit) {
    throw conflictError(
      `${hit.state.stateName} ne moze uci u ovaj rat: UN rezolucija #${hit.measure.resolutionNumber} zabranjuje ulazak.`,
      'un_war_entry_banned'
    );
  }
}

async function ensureNoUnArmsTradeEmbargo(simulationId, stateIds, actionLabel) {
  const hit = findCoveredState(await listActiveUnMeasures(simulationId, 'arms_trade_embargo'), stateIds);
  if (hit) {
    throw new Error(
      `${actionLabel} nije dozvoljena: ${hit.state.stateName} je pod UN embargom na trgovinu oruzjem (rezolucija #${hit.measure.resolutionNumber}).`
    );
  }
}

async function ensureNoUnFinancialSanctions(simulationId, stateIds) {
  const hit = findCoveredState(await listActiveUnMeasures(simulationId, 'financial_sanctions'), stateIds);
  if (hit) {
    throw new Error(
      `Transfer nije dozvoljen: ${hit.state.stateName} je pod UN finansijskim sankcijama (rezolucija #${hit.measure.resolutionNumber}).`
    );
  }
}

// Ekonomska pomoc: svaki potez UN trezor isplacuje po jednu ratu svakom primaocu.
// Ako trezor nema dovoljno za celu ratu, isplata se odlaze za naredni potez.
async function applyUnEconomicAid(simulationId) {
  const measures = await listActiveUnMeasures(simulationId, 'economic_aid');
  if (measures.length === 0) return;
  const organization = await getUnOrganizationInSimulation(simulationId);
  const unStateId = Number(organization.un_state_id);

  for (const measure of measures) {
    const installment = resolveAidInstallment(measure.amountPerState, measure.installmentCount, measure.paidInstallments);
    const total = installment * measure.states.length;
    if (installment <= 0) continue;
    if ((await readUnTreasuryBudget(simulationId, unStateId)) < total) {
      await run('UPDATE simulation_un_resolution_measures SET deferred_turns = deferred_turns + 1 WHERE id = ?;', [measure.id]);
      continue;
    }
    await applyUnTreasuryDelta(simulationId, unStateId, -total);
    for (const state of measure.states) {
      await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE simulation_id = ? AND id = ?;', [
        installment,
        simulationId,
        state.stateId
      ]);
      await recordStateIncome(state.stateId, STATE_INCOME.UN_AID, installment);
    }
    await run(
      `UPDATE simulation_un_resolution_measures
       SET paid_installments = paid_installments + 1, paid_amount = paid_amount + ?
       WHERE id = ?;`,
      [total, measure.id]
    );
  }
}

export { applyUnEconomicAid, ensureNoUnArmsTradeEmbargo, ensureNoUnFinancialSanctions, ensureNoUnWarEntryBan };

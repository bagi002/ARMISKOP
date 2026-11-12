import { all, run } from '../../config/database.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { STATE_INCOME } from '../../../../shared/economy/stateIncomePolicy.js';
import { doOwnersBorder } from '../../../../shared/map/index.js';
import { createMapDomain } from '../../models/simulationMapModel.js';
import { validationError } from '../../services/warErrors.js';
import { syncSimulationCities } from '../simulationCitySeedRepository.js';
import { findSimulationMap, saveMapOwnership } from '../simulationMapRepository.js';
import { transferMapTerritory } from '../simulationMapMutationRepository.js';
import { budgetShortageMessage, hasBudgetFor } from '../simulationStateBudgetPotRepository.js';
import { recordStateExpense } from '../simulationStateExpenseRepository.js';
import { recordStateIncome } from '../simulationStateIncomeLedgerRepository.js';
import { endTreaty, findActiveTreaty } from './treatyRepository.js';

// Provjera i izvrsenje zahtjeva ultimatuma (REQ-SW-368). "from" je posiljalac, "to" drzava kojoj je upucen.
async function findCity(simulationId, cityId) {
  const [row] = await all('SELECT id, name, state_id, map_cell, is_capital FROM simulation_cities WHERE simulation_id = ? AND id = ?;', [simulationId, cityId]);
  return row ?? null;
}

async function validateUltimatumDemand(simulationId, offer) {
  const { terms, fromStateId, toStateId } = offer;
  if (terms.demand === 'cells') {
    const map = await findSimulationMap(simulationId);
    if (!map || !doOwnersBorder(createMapDomain(map), map.holders, Number(fromStateId), Number(toStateId))) {
      throw validationError('Za granicne celije drzave moraju imati zajednicku granicu.', 'ultimatum_no_border');
    }
  } else if (terms.demand === 'city') {
    const city = await findCity(simulationId, terms.cityId);
    if (!city || Number(city.state_id) !== Number(toStateId)) throw validationError('Trazeni grad ne pripada drzavi kojoj je ultimatum upucen.', 'ultimatum_city');
    if (Number(city.is_capital) === 1) throw validationError('Ultimatum ne moze traziti glavni grad.', 'ultimatum_capital');
  } else if (terms.demand === 'leave_alliance') {
    if (!(await findActiveTreaty(simulationId, 'alliance', toStateId, terms.allyStateId))) {
      throw validationError('Drzava nema aktivan savez sa izabranom drzavom.', 'ultimatum_no_alliance');
    }
  }
}

async function moveKm2(fromStateId, toStateId, amount) {
  if (amount <= 0) return;
  await run('UPDATE simulation_states SET territories = territories - ? WHERE id = ?;', [amount, fromStateId]);
  await run('UPDATE simulation_states SET territories = territories + ? WHERE id = ?;', [amount, toStateId]);
}

async function transferBorderCells(simulationId, offer) {
  const map = await findSimulationMap(simulationId);
  const cells = await transferMapTerritory({
    simulationId, fromStateId: Number(offer.toStateId), toStateId: Number(offer.fromStateId),
    recognized: true, map, exactKm2: offer.terms.cellCount * map.cellKm2
  });
  if (cells.length === 0) throw validationError('Nema granicnih celija koje mogu preci posiljaocu.', 'ultimatum_no_cells');
  await saveMapOwnership(map);
  await moveKm2(offer.toStateId, offer.fromStateId, cells.length * map.cellKm2);
  await syncSimulationCities(simulationId);
  return `${cells.length} celija`;
}

async function transferCity(simulationId, offer) {
  const city = await findCity(simulationId, offer.terms.cityId);
  const map = await findSimulationMap(simulationId);
  const local = map?.landCells.findIndex((cell) => Number(cell) === Number(city.map_cell)) ?? -1;
  if (local < 0) throw validationError('Grad nije na mapi.', 'ultimatum_city_cell');
  map.holders[local] = Number(offer.fromStateId);
  map.officials[local] = Number(offer.fromStateId);
  await saveMapOwnership(map);
  await moveKm2(offer.toStateId, offer.fromStateId, map.cellKm2);
  await syncSimulationCities(simulationId);
  return `grad ${city.name}`;
}

async function transferMoney(simulationId, offer) {
  const amount = Number(offer.terms.amount);
  if (!(await hasBudgetFor(offer.toStateId, STATE_EXPENSE.BUDGET_TRANSFER, amount))) {
    throw validationError(budgetShortageMessage(STATE_EXPENSE.BUDGET_TRANSFER), 'ultimatum_budget');
  }
  const debit = await run(
    'UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE simulation_id = ? AND id = ? AND starting_budget >= ?;',
    [amount, simulationId, offer.toStateId, amount]
  );
  if (Number(debit.changes ?? 0) !== 1) throw validationError('Drzava nema dovoljno budzeta za trazeni iznos.', 'ultimatum_budget');
  await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE simulation_id = ? AND id = ?;', [amount, simulationId, offer.fromStateId]);
  await recordStateExpense(offer.toStateId, STATE_EXPENSE.BUDGET_TRANSFER, amount);
  await recordStateIncome(offer.fromStateId, STATE_INCOME.BUDGET_TRANSFER, amount);
  return `${Math.round(amount).toLocaleString('sr-RS')} EUR`;
}

async function leaveAlliance(simulationId, offer, turn) {
  const treaty = await findActiveTreaty(simulationId, 'alliance', offer.toStateId, offer.terms.allyStateId);
  await endTreaty(treaty.id, 'cancelled', turn, 'ultimatum');
  return 'izlazak iz saveza';
}

// Vraca kratak opis izvrsenog zahtjeva.
async function executeUltimatum(simulationId, offer, turn) {
  await validateUltimatumDemand(simulationId, offer);
  if (offer.terms.demand === 'cells') return transferBorderCells(simulationId, offer);
  if (offer.terms.demand === 'city') return transferCity(simulationId, offer);
  if (offer.terms.demand === 'money') return transferMoney(simulationId, offer);
  return leaveAlliance(simulationId, offer, turn);
}

export { executeUltimatum, validateUltimatumDemand };

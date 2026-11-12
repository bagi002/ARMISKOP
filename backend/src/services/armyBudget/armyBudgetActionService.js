import { validateArmyShares } from '../../../../shared/economy/index.js';
import { addToArmyPot, findBudgetArmy, listStateArmyBudgets, saveArmyShares } from '../../repositories/armyBudget/armyBudgetPotRepository.js';
import { resolveUnassigned } from '../../repositories/armyBudget/armyBudgetLedgerRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { conflictError, validationError } from '../warErrors.js';
import { loadBudgetState, presentStateArmyBudgets } from './armyBudgetReadService.js';

const BALANCE_TOLERANCE = 0.005;

// Procenti priliva kase Vojska po vojskama (REQ-SW-382); ostatak do 100 je nerasporedjen.
async function updateArmyBudgetShares(simulationIdValue, stateIdValue, payload) {
  const { simulation, state, military } = await loadBudgetState(simulationIdValue, stateIdValue);
  const armies = (await listStateArmyBudgets(state.id)).map((army) => ({ id: army.armyId, name: army.name }));
  const validated = validateArmyShares(payload?.shares ?? {}, armies);
  if (validated.error) throw validationError(validated.error, 'invalid_army_shares');
  await withTransaction(() => saveArmyShares(state.id, validated.shares));
  return presentStateArmyBudgets(simulation.id, state.id, military);
}

function parseArmyRef(value) {
  if (value === null || value === undefined || value === '') return null;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw validationError('Neispravan ID vojske.', 'invalid_army');
  return id;
}

async function resolveStateArmy(stateId, armyId) {
  if (armyId === null) return null;
  const army = await findBudgetArmy(armyId);
  if (!army || army.stateId !== stateId) throw validationError('Vojska ne pripada ovoj drzavi.', 'invalid_army');
  return army;
}

// Prenos izmedju nerasporedjenog dijela i budzeta vojske ili dvije vojske iste drzave (REQ-SW-386).
async function transferArmyBudget(simulationIdValue, stateIdValue, payload) {
  const { simulation, state, military } = await loadBudgetState(simulationIdValue, stateIdValue);
  const fromId = parseArmyRef(payload?.fromArmyId);
  const toId = parseArmyRef(payload?.toArmyId);
  const amount = Math.round(Number(payload?.amount) * 100) / 100;
  if (fromId === toId) throw validationError('Izvor i cilj prenosa moraju biti razliciti.', 'invalid_transfer');
  if (!Number.isFinite(amount) || amount <= 0) throw validationError('Iznos prenosa mora biti pozitivan.', 'invalid_amount');
  const fromArmy = await resolveStateArmy(state.id, fromId);
  const toArmy = await resolveStateArmy(state.id, toId);
  const available = fromArmy ? fromArmy.balance : await resolveUnassigned(state.id, military);
  if (Math.max(0, available) + BALANCE_TOLERANCE < amount) {
    const source = fromArmy ? `budzetu vojske "${fromArmy.name}"` : 'nerasporedjenom dijelu kase "Vojska"';
    throw conflictError(`U ${source} nema dovoljno sredstava za prenos.`, 'insufficient_budget');
  }
  await withTransaction(async () => {
    if (fromArmy) await addToArmyPot(fromArmy.armyId, -amount);
    if (toArmy) await addToArmyPot(toArmy.armyId, amount);
  });
  return presentStateArmyBudgets(simulation.id, state.id, military);
}

export { transferArmyBudget, updateArmyBudgetShares };

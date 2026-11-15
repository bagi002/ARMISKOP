import { findTurnNumber } from '../repositories/simulationTurnReadinessRepository.js';
import { conflictError, validationError } from './warErrors.js';

// Obracun poteza (commit + sve AI faze) se izvrsava najvise jednom istovremeno po simulaciji.
const activeTurns = new Set();

function parseExpectedTurnNumber(payloadValue) {
  const value = payloadValue?.expectedTurnNumber;
  if (value === undefined || value === null) return null;
  const turnNumber = Number(value);
  if (!Number.isInteger(turnNumber) || turnNumber < 0) {
    throw validationError('expectedTurnNumber mora biti nenegativan ceo broj.', 'invalid_expected_turn');
  }
  return turnNumber;
}

async function ensureExpectedTurn(simulationId, expectedTurnNumber) {
  if (expectedTurnNumber === null) return;
  const currentTurnNumber = await findTurnNumber(simulationId);
  if (currentTurnNumber !== expectedTurnNumber) {
    throw conflictError(
      `Potez ${expectedTurnNumber} je vec obracunat (trenutni potez je ${currentTurnNumber}).`,
      'turn_already_processed'
    );
  }
}

async function runTurnExclusive(simulationId, expectedTurnNumber, execute) {
  if (activeTurns.has(simulationId)) {
    throw conflictError('Potez se vec obracunava; sacekaj da se zavrsi.', 'turn_in_progress');
  }
  activeTurns.add(simulationId);
  try {
    await ensureExpectedTurn(simulationId, expectedTurnNumber);
    return await execute();
  } finally {
    activeTurns.delete(simulationId);
  }
}

export { parseExpectedTurnNumber, runTurnExclusive };

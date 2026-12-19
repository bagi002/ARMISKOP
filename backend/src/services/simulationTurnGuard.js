import { findTurnNumber } from '../repositories/simulationTurnReadinessRepository.js';
import { conflictError, validationError } from './warErrors.js';

// Obracun poteza (commit + sve AI faze) se izvrsava najvise jednom istovremeno po simulaciji.
// Vrijednost je potez od kojeg je obracun poceo: expectedTurnNumber pozivaoca (REQ-SW-665).
const activeTurns = new Map();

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
  activeTurns.set(simulationId, null);
  try {
    await ensureExpectedTurn(simulationId, expectedTurnNumber);
    activeTurns.set(simulationId, expectedTurnNumber);
    return await execute();
  } finally {
    activeTurns.delete(simulationId);
  }
}

// Novi broj je upisan odmah posle osnovnog obracuna, a AI faze i hronika tek slijede:
// igracima se objavljuje tek kada je cio obracun gotov (REQ-SW-665).
async function findCompletedTurnNumber(simulationId) {
  const current = await findTurnNumber(simulationId);
  return activeTurns.get(Number(simulationId)) ?? current;
}

function isTurnProcessing(simulationId) {
  return activeTurns.has(Number(simulationId));
}

export { ensureExpectedTurn, findCompletedTurnNumber, isTurnProcessing, parseExpectedTurnNumber, runTurnExclusive };

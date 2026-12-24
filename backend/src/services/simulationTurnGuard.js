import { findTurnNumber } from '../repositories/simulationTurnReadinessRepository.js';
import { conflictError, validationError } from './warErrors.js';

// Obracun poteza (commit + sve AI faze) se izvrsava najvise jednom istovremeno po simulaciji.
// Čuva potvrđeni potez, grubu fazu obrade i korak odluka dok je zaključavanje aktivno (REQ-SW-665, REQ-SW-666, REQ-SW-1454).
const activeTurns = new Map();

function parseExpectedTurnNumber(payloadValue) {
  const value = payloadValue?.expectedTurnNumber;
  if (value === undefined || value === null) return null;
  const turnNumber = Number(value);
  if (!Number.isInteger(turnNumber) || turnNumber < 0) {
    throw validationError('expectedTurnNumber mora biti nenegativan cijeli broj.', 'invalid_expected_turn');
  }
  return turnNumber;
}

async function ensureExpectedTurn(simulationId, expectedTurnNumber) {
  if (expectedTurnNumber === null) return;
  const currentTurnNumber = await findTurnNumber(simulationId);
  if (currentTurnNumber !== expectedTurnNumber) {
    throw conflictError(
      `Potez ${expectedTurnNumber} je već obračunat (trenutni potez je ${currentTurnNumber}).`,
      'turn_already_processed'
    );
  }
}

async function runTurnExclusive(simulationId, expectedTurnNumber, execute) {
  if (activeTurns.has(simulationId)) {
    throw conflictError('Potez se već obračunava; sačekaj da se završi.', 'turn_in_progress');
  }
  const activity = { turnNumber: null, phase: 'calculation', step: null };
  activeTurns.set(simulationId, activity);
  try {
    await ensureExpectedTurn(simulationId, expectedTurnNumber);
    activity.turnNumber = expectedTurnNumber ?? await findTurnNumber(simulationId);
    return await execute((phase, step = null) => { activity.phase = phase; activity.step = step; });
  } finally {
    activeTurns.delete(simulationId);
  }
}

// Novi broj je upisan odmah posle osnovnog obracuna, a AI faze i hronika tek slijede:
// igracima se objavljuje tek kada je cio obracun gotov (REQ-SW-665).
async function readTurnActivity(simulationId) {
  const current = await findTurnNumber(simulationId);
  const active = activeTurns.get(Number(simulationId));
  return {
    turnNumber: active?.turnNumber ?? current,
    processing: Boolean(active),
    processingPhase: active?.phase ?? null,
    processingStep: active?.step ?? null
  };
}

export { ensureExpectedTurn, parseExpectedTurnNumber, readTurnActivity, runTurnExclusive };

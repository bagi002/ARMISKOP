import { PENDING_DECISION_STATUS, findMandateOption, resolvePendingExpiry } from '../../../../shared/government/index.js';
import { run } from '../../config/database.js';
import {
  findPendingDecision,
  insertPendingDecision,
  listStatePendingDecisions,
  resolvePendingDecision
} from '../../repositories/government/pendingDecisionRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { conflictError, notFoundError, WarError } from '../warErrors.js';
import { PENDING_DECISION_EXECUTORS } from './pendingDecisionExecutors.js';

// Odluke koje cekaju potvrdu (REQ-SW-378). Paketi registruju izvrsioca po vrsti: execute(simulationId, decision, turnNumber)
// vraca opis ishoda ili baca gresku (tada odluka dobija status failed sa razlogom).
const EXECUTORS = new Map();

function registerPendingDecisionExecutor(kind, execute) {
  EXECUTORS.set(kind, execute);
}

Object.entries(PENDING_DECISION_EXECUTORS).forEach(([kind, execute]) => registerPendingDecisionExecutor(kind, execute));

// Poziva se unutar transakcije (npr. iz poteza); visibleTurn je potez u kojem GM prvi put vidi odluku.
async function createPendingDecision({ simulationId, stateId, post, optionKey, kind, payload, summary, visibleTurn }) {
  if (!findMandateOption(optionKey)) throw new Error(`Nepoznata opcija mandata: ${optionKey}`);
  return insertPendingDecision({
    simulationId, stateId, post, optionKey, kind, payload, summary,
    createdTurn: visibleTurn,
    expiresTurn: resolvePendingExpiry(visibleTurn)
  });
}

async function loadDecisionContext(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  return { simulation, state, turnNumber: await findSimulationTurnNumber(simulation.id) };
}

async function getPendingDecisionsRecord(simulationIdValue, stateIdValue) {
  const { state, turnNumber } = await loadDecisionContext(simulationIdValue, stateIdValue);
  return { turnNumber, ...(await listStatePendingDecisions(state.id)) };
}

async function loadOpenDecision(simulationId, stateId, decisionIdValue) {
  const decision = await findPendingDecision(simulationId, Number(decisionIdValue));
  if (!decision || decision.stateId !== stateId) throw notFoundError('Odluka nije pronadjena.', 'pending_decision_not_found');
  if (decision.status !== PENDING_DECISION_STATUS.PENDING) throw conflictError('Odluka je vec rijesena.', 'pending_decision_closed');
  return decision;
}

async function runExecutor(simulationId, decision, turnNumber) {
  const execute = EXECUTORS.get(decision.kind);
  if (!execute) return { status: PENDING_DECISION_STATUS.FAILED, note: 'Ova vrsta odluke jos nema izvrsioca.' };
  await run('SAVEPOINT pending_decision_execute;');
  try {
    const note = await execute(simulationId, decision, turnNumber);
    await run('RELEASE pending_decision_execute;');
    return { status: PENDING_DECISION_STATUS.CONFIRMED, note: note ?? null };
  } catch (error) {
    await run('ROLLBACK TO pending_decision_execute;');
    await run('RELEASE pending_decision_execute;');
    if (!(error instanceof WarError)) throw error;
    return { status: PENDING_DECISION_STATUS.FAILED, note: error.message };
  }
}

// reason: opciono obrazlozenje onoga ko odgovara (npr. premijer drzave kojoj je ponuda upucena).
async function answerPendingDecision(simulationIdValue, stateIdValue, decisionIdValue, answer, reason = null) {
  const { simulation, state, turnNumber } = await loadDecisionContext(simulationIdValue, stateIdValue);
  await withTransaction(async () => {
    const decision = await loadOpenDecision(simulation.id, state.id, decisionIdValue);
    const outcome = answer === 'confirm'
      ? await runExecutor(simulation.id, decision, turnNumber)
      : { status: PENDING_DECISION_STATUS.REJECTED, note: null };
    const note = [reason, outcome.note].filter(Boolean).join(' ') || null;
    await resolvePendingDecision(decision.id, { status: outcome.status, turnNumber, note });
  });
  return getPendingDecisionsRecord(simulation.id, state.id);
}

export { answerPendingDecision, createPendingDecision, getPendingDecisionsRecord, registerPendingDecisionExecutor };

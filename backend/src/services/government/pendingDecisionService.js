import { applyRightsDemandCounter } from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS, findMandateOption, resolvePendingExpiry } from '../../../../shared/government/index.js';
import { run } from '../../config/database.js';
import {
  deferPendingDecision,
  findPendingDecision,
  insertPendingDecision,
  listOpenPendingDecisions,
  listStatePendingDecisions,
  resolvePendingDecision
} from '../../repositories/government/pendingDecisionRepository.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { insertRightsAnswers } from '../../repositories/confederation/rightsAnswerRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { mapStatePlayers } from '../../repositories/simulationPlayerRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { findSimulationEconomyHeader } from '../../repositories/simulationEconomyReadRepository.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { conflictError, notFoundError, WarError } from '../warErrors.js';
import { PENDING_DECISION_EXECUTORS } from './pendingDecisionExecutors.js';
import { respondIndependenceByDecision } from '../confederation/independenceService.js';
import { closeOpenVotes, isWaitingForVotes, settleJoinVetoes } from '../confederation/joinVoteService.js';
import { recordPlayerVeto } from '../confederation/confederationVetoService.js';
import { isWaitingForIndependenceVotes } from '../confederation/independenceVoteService.js';
import { applyRightsDemandAccepted, applyRightsDemandRejected } from '../confederation/rightsDemandOutcome.js';

// Odluke koje cekaju potvrdu (REQ-SW-378). Paketi registruju izvrsioca po vrsti: execute(simulationId, decision, turnNumber)
// vraca opis ishoda ili baca gresku (tada odluka dobija status failed sa razlogom).
const EXECUTORS = new Map();

function registerPendingDecisionExecutor(kind, execute) {
  EXECUTORS.set(kind, execute);
}

// Ugradjeni izvrsioci se citaju tek pri izvrsenju: pendingDecisionExecutors je u kruznom lancu importa
// (rat/mir -> vlada -> odluke), pa citanje na nivou modula baca TDZ gresku zavisno od redoslijeda ucitavanja.
function findExecutor(kind) {
  return EXECUTORS.get(kind) ?? PENDING_DECISION_EXECUTORS[kind];
}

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

// options.player: igrac iz partije sa sjedistima (bez njega se ne filtrira, kao u GM partiji).
// Samo citanje: bez sinhronizacije gradova (ona pise u bazu i na trzistu je sudarala sa drugim zahtjevima, #608).
async function getOpenPendingDecisionsForSimulation(simulationIdValue, { player } = {}) {
  const simulation = await findSimulationEconomyHeader(parsePositiveInteger(simulationIdValue, 'ID simulacije'));
  if (!simulation) throw notFoundError('Simulacija nije pronadjena.', 'simulation_not_found');
  const turnNumber = await findSimulationTurnNumber(simulation.id);
  const pending = await listOpenPendingDecisions(simulation.id);
  if (player === undefined || player?.isGm) return { turnNumber, pending };
  const owners = await mapStatePlayers(simulation.id);
  return { turnNumber, pending: pending.filter((decision) => player !== null && owners.get(decision.stateId) === player.id) };
}

async function loadOpenDecision(simulationId, stateId, decisionIdValue) {
  const decision = await findPendingDecision(simulationId, Number(decisionIdValue));
  if (!decision || decision.stateId !== stateId) throw notFoundError('Odluka nije pronadjena.', 'pending_decision_not_found');
  if (decision.status !== PENDING_DECISION_STATUS.PENDING) throw conflictError('Odluka je vec rijesena.', 'pending_decision_closed');
  return decision;
}

async function runExecutor(simulationId, decision, turnNumber) {
  const execute = findExecutor(decision.kind);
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

async function runIndependenceAnswer(simulationId, decision, answer, extras) {
  await run('SAVEPOINT pending_decision_execute;');
  try {
    const result = await respondIndependenceByDecision(simulationId, decision, answer, extras);
    await run('RELEASE pending_decision_execute;');
    const note = result.response === 'war'
      ? `Objavljen rat #${result.warId} protiv ${result.republicName}. Podjela ${result.splitPercent}% (${result.splitCount} jedinica).`
      : `Mirno rjesenje: prolaz ${result.passageTurns} poteza, raspad ${result.splitPercent}% (${result.splitCount} jedinica).`;
    return { status: PENDING_DECISION_STATUS.CONFIRMED, note: [result.voteNote, note].filter(Boolean).join(' ') };
  } catch (error) {
    await run('ROLLBACK TO pending_decision_execute;');
    await run('RELEASE pending_decision_execute;');
    if (!(error instanceof WarError)) throw error;
    return { status: PENDING_DECISION_STATUS.FAILED, note: error.message };
  }
}

// reason: opciono obrazlozenje; extras: passageTurns/splitPercent/targetArmyId za mirni odgovor na nezavisnost.
async function answerPendingDecision(simulationIdValue, stateIdValue, decisionIdValue, answer, reason = null, extras = {}) {
  const { simulation, state, turnNumber } = await loadDecisionContext(simulationIdValue, stateIdValue);
  await withTransaction(async () => {
    const decision = await loadOpenDecision(simulation.id, state.id, decisionIdValue);
    const isJoin = decision.kind === 'confederation_join';
    // Prijem ne moze prije kraja glasanja (REQ-SW-733); zahtjev ostaje otvoren, odbijanje je uvijek moguce.
    if (isJoin && answer === 'confirm' && await isWaitingForVotes(simulation.id, decision, turnNumber)) {
      throw conflictError('Clanice konfederacije jos glasaju o prijemu; odluka je moguca od sledeceg poteza.', 'confederation_vote_open');
    }
    // Clanice jos glasaju o nezavisnosti (REQ-SW-802): odgovor konfederacije je moguc od sledeceg poteza.
    if (decision.kind === 'independence_response' && await isWaitingForIndependenceVotes(simulation.id, {
      crisisId: decision.payload?.crisisId, sinceTurn: decision.createdTurn
    }, turnNumber)) {
      throw conflictError('Clanice konfederacije jos glasaju o nezavisnosti; odgovor je moguc od sledeceg poteza.', 'independence_vote_open');
    }
    // Veto republike na odluci glasanja (REQ-SW-897): obara odluku KF, a glasanje te clanice se zatvara.
    if (answer === 'veto') {
      const vetoNote = await recordPlayerVeto(simulation.id, decision, turnNumber, extras.vetoOutcome ?? null);
      await resolvePendingDecision(decision.id, { status: PENDING_DECISION_STATUS.REJECTED, turnNumber, note: [reason, vetoNote].filter(Boolean).join(' ') });
      return;
    }
    // AI veto se upisuje prije izvrsenja, van savepoint-a izvrsioca, da se pravo potrosi i kad prijem padne.
    if (isJoin && answer === 'confirm') await settleJoinVetoes(simulation.id, decision);
    const rulesBefore = decision.kind === 'confederation_rights_demand'
      ? await findMemberRules(simulation.id, Number(decision.payload.memberId))
      : null;
    let outcome;
    if (decision.kind === 'independence_response' && ['war', 'peaceful', 'confirm', 'reject'].includes(answer)) {
      outcome = await runIndependenceAnswer(simulation.id, decision, answer, extras);
    } else if (answer === 'confirm') {
      const isRightsDemand = decision.kind === 'confederation_rights_demand';
      const previousRules = rulesBefore;
      let toExecute = decision;
      if (isRightsDemand || decision.kind === 'confederation_rights_propose') {
        toExecute = { ...decision, payload: applyRightsDemandCounter(decision.payload, extras, isRightsDemand ? {} : undefined) };
      }
      outcome = await runExecutor(simulation.id, toExecute, turnNumber);
      if (previousRules && outcome.status === PENDING_DECISION_STATUS.CONFIRMED) {
        const relationNote = await applyRightsDemandAccepted(simulation.id, decision, previousRules, extras, turnNumber);
        if (relationNote) outcome = { ...outcome, note: [outcome.note, relationNote].filter(Boolean).join(' ') };
      }
    } else {
      outcome = { status: PENDING_DECISION_STATUS.REJECTED, note: null };
      if (decision.kind === 'confederation_rights_demand') {
        outcome.note = await applyRightsDemandRejected(simulation.id, decision, turnNumber);
      }
    }
    const note = [reason, outcome.note].filter(Boolean).join(' ') || null;
    await resolvePendingDecision(decision.id, { status: outcome.status, turnNumber, note });
    if (isJoin) await closeOpenVotes(simulation.id, decision, turnNumber, 'Glasanje je zavrseno.');
    if (decision.kind === 'confederation_rights_demand') await insertRightsAnswers(simulation.id, turnNumber, { [decision.id]: rulesBefore });
  });
  return getPendingDecisionsRecord(simulation.id, state.id);
}

// "Cekaj sledeci potez": pomjera istek na trenutniPotez + 1 (REQ-SW-534).
async function deferPendingDecisionRecord(simulationIdValue, stateIdValue, decisionIdValue) {
  const { simulation, state, turnNumber } = await loadDecisionContext(simulationIdValue, stateIdValue);
  await withTransaction(async () => {
    const decision = await loadOpenDecision(simulation.id, state.id, decisionIdValue);
    await deferPendingDecision(decision.id, turnNumber + 1);
  });
  return getPendingDecisionsRecord(simulation.id, state.id);
}

export {
  answerPendingDecision,
  createPendingDecision,
  deferPendingDecisionRecord,
  getOpenPendingDecisionsForSimulation,
  getPendingDecisionsRecord,
  registerPendingDecisionExecutor
};

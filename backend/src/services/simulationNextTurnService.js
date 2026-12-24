import { executeSimulationNextTurn, resolveNextTurnTimeline } from '../repositories/simulationTurnRepository.js';
import { findSimulationById } from '../repositories/simulationRepository.js';
import { catchUpAiTurnPhases, runAiTurnPhases } from './aiTurnPhasesService.js';
import { listNextTurnBattleProposals } from '../repositories/simulationBattleRoundPreviewRepository.js';
import { conflictError, validationError } from './warErrors.js';
import { ensureObjectPayload, parsePositiveInteger } from './simulationWarValidation.js';
import { withTurnReadCache } from '../config/turnReadCache.js';
import { captureTurnBaseline } from './turnReport/turnReportCapture.js';
import { parseExpectedTurnNumber, runTurnExclusive } from './simulationTurnGuard.js';
import { returnInvalidDeploymentsSafely } from './alliedDeployment/deploymentReturnService.js';
import { withdrawForeignParticipantsBeforeBattles } from './independenceWar/independenceForeignWithdrawalService.js';

function normalizeLossEntries(value, label) {
  if (value === undefined) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw validationError(`${label} moraju biti lista stavki.`, 'invalid_round_losses');
  }

  return value.map((entry) => {
    const lostQuantity = Number(entry?.lostQuantity);

    if (!Number.isInteger(lostQuantity) || lostQuantity < 0) {
      throw validationError(`${label}: izgubljena količina mora biti nenegativan cijeli broj.`, 'round_loss_out_of_range');
    }

    return { stackId: parsePositiveInteger(entry?.stackId, `${label}: ID stacka`), lostQuantity };
  });
}

function normalizeBattleRoundApproval(entry) {
  const approval = ensureObjectPayload(entry);
  const frontPositionAfter = Number(approval.frontPositionAfter);

  if (typeof approval.snapshotToken !== 'string' || approval.snapshotToken.length === 0) {
    throw validationError('Odobrenje kruga mora sadržati token predloga.', 'round_snapshot_token_required');
  }

  if (!Number.isInteger(frontPositionAfter)) {
    throw validationError('Linija fronta mora biti cijeli broj km².', 'round_front_out_of_range');
  }

  return {
    battleId: parsePositiveInteger(approval.battleId, 'ID bitke'),
    snapshotToken: approval.snapshotToken,
    frontPositionAfter,
    attackerLosses: normalizeLossEntries(approval.attackerLosses, 'Gubici napadača'),
    defenderLosses: normalizeLossEntries(approval.defenderLosses, 'Gubici odbrane')
  };
}

function normalizeBattleApprovals(payloadValue) {
  const battleRounds = payloadValue?.battleRounds;

  if (battleRounds === undefined || battleRounds === null) {
    return null;
  }

  if (!Array.isArray(battleRounds)) {
    throw validationError('battleRounds mora biti lista odobrenih krugova.', 'invalid_round_approvals');
  }

  const approvals = new Map();

  for (const approval of battleRounds.map(normalizeBattleRoundApproval)) {
    if (approvals.has(approval.battleId)) {
      throw validationError('Ista bitka je odobrena više puta.', 'duplicate_round_approval');
    }

    approvals.set(approval.battleId, approval);
  }

  return approvals;
}

async function getNextTurnBattlePreviewRecord(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  // Pregled za odobravanje ne smije nuditi bitke koje ce povlacenje trece drzave zatvoriti (Issue #409).
  await withdrawForeignParticipantsBeforeBattles(simulationId);
  // Poslate jedinice bez vazeceg saveza se vracaju prije bitaka (REQ-SW-940).
  await returnInvalidDeploymentsSafely(simulationId);
  const timeline = await resolveNextTurnTimeline(simulationId);

  return {
    simulationId,
    turnNumber: timeline.nextTurnNumber - 1,
    nextYear: timeline.nextYear,
    nextMonth: timeline.nextMonth,
    battles: await listNextTurnBattleProposals(simulationId, timeline.nextTurnNumber)
  };
}

// Preko API-ja sledeci potez sa aktivnim bitkama zahteva korisnicki odobren obracun svake bitke.
// Isti potez se ne obracunava dvaput: zakljucavanje po simulaciji + ocekivani broj poteza (REQ-SW-520).
async function executeSimulationNextTurnRecord(simulationIdValue, payloadValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const battleApprovals = normalizeBattleApprovals(payloadValue);
  const expectedTurnNumber = parseExpectedTurnNumber(payloadValue);
  return runTurnExclusive(simulationId, expectedTurnNumber, (reportPhase) =>
    withTurnReadCache(() => runNextTurn(simulationId, battleApprovals, reportPhase))
  );
}

async function runNextTurn(simulationId, battleApprovals, reportPhase) {
  // Prekinut prethodni obracun (npr. restart servera posle commit-a): AI faze tog poteza se dovrse prvo (REQ-SW-723).
  await catchUpAiTurnPhases(simulationId);
  // Treca drzava izlazi prije obracuna bitaka, ne tek u AI fazama poslije njega (REQ-SW-906, Issue #409).
  await withdrawForeignParticipantsBeforeBattles(simulationId);
  // Poslate jedinice bez vazeceg saveza se vracaju prije bitaka (REQ-SW-940).
  await returnInvalidDeploymentsSafely(simulationId);
  if (!battleApprovals) {
    const { nextTurnNumber } = await resolveNextTurnTimeline(simulationId);
    const pendingBattles = await listNextTurnBattleProposals(simulationId, nextTurnNumber);

    if (pendingBattles.length > 0) {
      throw conflictError(
        'U ovom potezu postoje bitke čiji obračun mora biti pregledan i odobren.',
        'battle_round_approval_required'
      );
    }
  }

  {
    const timing = process.env.ARMISKOP_TURN_TIMING === '1';
    const started = timing ? Date.now() : 0;
    await captureTurnBaseline(simulationId);
    await executeSimulationNextTurn(simulationId, { battleApprovals: battleApprovals ?? new Map() });
    if (timing) console.info(`[turn-timing] Osnovni obračun poteza: ${Date.now() - started}ms`);
  }
  reportPhase('decisions');
  await runAiTurnPhases(simulationId, reportPhase);
  return findSimulationById(simulationId);
}

export { executeSimulationNextTurnRecord, getNextTurnBattlePreviewRecord };

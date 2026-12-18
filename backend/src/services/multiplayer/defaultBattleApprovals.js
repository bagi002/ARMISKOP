import { resolveNextTurnTimeline } from '../../repositories/simulationTurnRepository.js';
import { listNextTurnBattleProposals } from '../../repositories/simulationBattleRoundPreviewRepository.js';
import { withdrawForeignParticipantsBeforeBattles } from '../independenceWar/independenceForeignWithdrawalService.js';

function toLossEntries(lossLines) {
  return lossLines.map((line) => ({ stackId: line.stackId, lostQuantity: Number(line.proposedLostQuantity ?? 0) }));
}

// Multiplayer nema prozor za odobravanje bitaka: svaki krug se obracunava tacno po predlogu.
function buildDefaultBattleRounds(proposals) {
  return proposals.map((proposal) => ({
    battleId: proposal.battleId,
    snapshotToken: proposal.snapshotToken,
    frontPositionAfter: proposal.proposedFrontPositionAfter,
    attackerLosses: toLossEntries(proposal.attacker.lossLines),
    defenderLosses: toLossEntries(proposal.defender.lossLines)
  }));
}

async function loadDefaultBattleRounds(simulationId) {
  // Povlacenje trece drzave prije predloga: odobrenja ne smiju sadrzati bitke koje ce ono zatvoriti (Issue #409).
  await withdrawForeignParticipantsBeforeBattles(simulationId);
  const { nextTurnNumber } = await resolveNextTurnTimeline(simulationId);
  return buildDefaultBattleRounds(await listNextTurnBattleProposals(simulationId, nextTurnNumber));
}

export { buildDefaultBattleRounds, loadDefaultBattleRounds };

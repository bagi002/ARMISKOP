import { all } from '../../config/database.js';
import {
  findProposal,
  listPendingAiProposals,
  resolveProposal,
  saveAiApprovals
} from '../../repositories/simulationMultiplayerProposalRepository.js';
import { mapStateNames } from '../../repositories/simulationPlayerRepository.js';
import { executeProposal, isFullyApproved } from './multiplayerProposalService.js';
import { resolveAiConsent } from './aiConsentResolvers.js';
import { listAiControlledStateIds } from './aiStateControl.js';
import { settleAiStateDecisions } from './aiDecisionSettlement.js';

// Faza AI drzava u obracunu poteza (REQ-SW-574): odgovori na predloge igraca i zatvaranje odluka AI drzava.
// U GM i GM multiplayer partiji nema AI drzava, pa faza ne radi nista.

async function currentTurn(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return Number(row?.turn_number ?? 0);
}

// Svaka AI drzava koja jos nije odlucila daje odgovor; jedno odbijanje zatvara predlog.
async function resolveAiProposal(simulationId, proposal, names) {
  let approved = [...proposal.aiApprovedStateIds];
  for (const stateId of proposal.requiredAiStateIds.filter((id) => !approved.includes(id))) {
    const verdict = await resolveAiConsent(simulationId, proposal, stateId);
    const name = names.get(stateId) ?? `Drzava ${stateId}`;
    if (!verdict.accept) {
      await resolveProposal(simulationId, proposal.id, {
        status: 'rejected', resultMessage: `AI drzava ${name} odbija: ${verdict.reason}.`, turn: await currentTurn(simulationId)
      });
      return findProposal(simulationId, proposal.id);
    }
    approved = [...approved, stateId];
  }
  await saveAiApprovals(simulationId, proposal.id, approved);
  const next = { ...proposal, aiApprovedStateIds: approved };
  return isFullyApproved(next) ? executeProposal(simulationId, next) : findProposal(simulationId, proposal.id);
}

async function resolveAiProposals(simulationId) {
  const proposals = await listPendingAiProposals(simulationId);
  if (!proposals.length) return [];
  const names = await mapStateNames(simulationId);
  const results = [];
  for (const proposal of proposals) results.push(await resolveAiProposal(simulationId, proposal, names));
  return results;
}

async function applyAiStateTurn(simulationId) {
  const aiStateIds = await listAiControlledStateIds(simulationId);
  if (!aiStateIds.size) return { proposals: [], decisions: [] };
  const proposals = await resolveAiProposals(simulationId);
  const decisions = await settleAiStateDecisions(simulationId, aiStateIds);
  return { proposals, decisions };
}

export { applyAiStateTurn, resolveAiProposals };

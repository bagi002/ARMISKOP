import { all } from '../../config/database.js';
import {
  findProposal,
  insertProposal,
  listRecentProposals,
  resolveProposal,
  saveApprovals
} from '../../repositories/simulationMultiplayerProposalRepository.js';
import { createSimulationStateBudgetTransferRecord } from '../simulationStateBudgetTransferService.js';
import { addWarParticipantRecords, createPeaceAgreementRecord } from '../simulationWarService.js';
import { mapStateNames } from '../../repositories/simulationPlayerRepository.js';
import { budgetTransferConsent, peaceConsent, warParticipantsConsent } from './consentRules.js';

const CONSENT_RESOLVERS = {
  budget_transfer: (ctx) => budgetTransferConsent(ctx.simulationId, ctx.playerId, ctx.body),
  war_participants: (ctx) => warParticipantsConsent(ctx.simulationId, ctx.playerId, ctx.warId, ctx.body),
  peace_agreement: (ctx) => peaceConsent(ctx.simulationId, ctx.playerId, ctx.warId, ctx.body)
};

const EXECUTORS = {
  budget_transfer: (simulationId, payload) => createSimulationStateBudgetTransferRecord(simulationId, payload),
  war_participants: (simulationId, { warId, ...payload }) => addWarParticipantRecords(simulationId, warId, payload),
  peace_agreement: (simulationId, { warId, body }) => createPeaceAgreementRecord(simulationId, warId, body)
};

async function currentTurn(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return Number(row?.turn_number ?? 0);
}

function forbidden(message) {
  return Object.assign(new Error(message), { statusCode: 403 });
}

// Vraca null kada radnja ne trazi pristanak (izvrsava je postojeci kontroler) ili kreiran predlog.
async function proposeIfConsentNeeded(kind, ctx) {
  const consent = await CONSENT_RESOLVERS[kind](ctx);
  if (consent.denial) throw forbidden(consent.denial);
  const requiredAiStateIds = consent.requiredAiStateIds ?? [];
  if (consent.requiredPlayerIds.length === 0 && requiredAiStateIds.length === 0) return null;
  return insertProposal(ctx.simulationId, {
    kind,
    payload: consent.payload,
    summary: consent.summary,
    proposerPlayerId: ctx.playerId,
    requiredPlayerIds: consent.requiredPlayerIds,
    requiredAiStateIds,
    createdTurn: await currentTurn(ctx.simulationId)
  });
}

async function loadPendingProposal(simulationId, proposalId) {
  const proposal = await findProposal(simulationId, proposalId);
  if (!proposal) throw Object.assign(new Error('Predlog nije pronadjen.'), { statusCode: 404 });
  if (proposal.status !== 'pending') throw new Error('Predlog je vec zatvoren.');
  return proposal;
}

// Predlog se izvrsava tek kada su pristali svi igraci i sve AI drzave (AI odlucuje u obracunu poteza, REQ-SW-574).
function isFullyApproved(proposal) {
  return proposal.requiredPlayerIds.every((id) => proposal.approvedPlayerIds.includes(id))
    && proposal.requiredAiStateIds.every((id) => proposal.aiApprovedStateIds.includes(id));
}

async function executeProposal(simulationId, proposal) {
  const turn = await currentTurn(simulationId);
  try {
    await EXECUTORS[proposal.kind](simulationId, proposal.payload);
    await resolveProposal(simulationId, proposal.id, { status: 'accepted', turn });
  } catch (error) {
    await resolveProposal(simulationId, proposal.id, { status: 'failed', resultMessage: error.message, turn });
  }
  return findProposal(simulationId, proposal.id);
}

async function acceptProposal(simulationId, playerId, proposalId) {
  const proposal = await loadPendingProposal(simulationId, proposalId);
  if (!proposal.requiredPlayerIds.includes(playerId)) throw forbidden('Ovaj predlog ne ceka tvoj pristanak.');
  const approved = [...new Set([...proposal.approvedPlayerIds, playerId])];
  await saveApprovals(simulationId, proposal.id, approved);
  const complete = isFullyApproved({ ...proposal, approvedPlayerIds: approved });
  return complete ? executeProposal(simulationId, { ...proposal, approvedPlayerIds: approved }) : findProposal(simulationId, proposal.id);
}

async function rejectProposal(simulationId, playerId, proposalId) {
  const proposal = await loadPendingProposal(simulationId, proposalId);
  const isProposer = proposal.proposerPlayerId === playerId;
  if (!isProposer && !proposal.requiredPlayerIds.includes(playerId)) throw forbidden('Ovaj predlog ne ceka tvoj odgovor.');
  await resolveProposal(simulationId, proposal.id, {
    status: isProposer ? 'cancelled' : 'rejected',
    turn: await currentTurn(simulationId)
  });
  return findProposal(simulationId, proposal.id);
}

// Inbox prikazuje i AI drzave koje jos odlucuju, sa imenom.
async function listProposals(simulationId) {
  const proposals = await listRecentProposals(simulationId);
  if (!proposals.some((proposal) => proposal.requiredAiStateIds.length)) return proposals;
  const names = await mapStateNames(simulationId);
  return proposals.map((proposal) => ({
    ...proposal,
    requiredAiStates: proposal.requiredAiStateIds.map((id) => ({
      id, name: names.get(id) ?? `Drzava ${id}`, approved: proposal.aiApprovedStateIds.includes(id)
    }))
  }));
}

export { acceptProposal, executeProposal, isFullyApproved, listProposals, proposeIfConsentNeeded, rejectProposal };

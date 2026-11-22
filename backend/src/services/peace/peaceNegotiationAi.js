import { buildAiCounterBody, canCounterRound, currentRound } from '../../../../shared/peace/negotiationPolicy.js';
import { listOpenNegotiations } from '../../repositories/peace/peaceNegotiationRepository.js';
import { listWarParticipantOwners } from '../../repositories/simulationOwnershipRepository.js';
import { mapStateNames } from '../../repositories/simulationPlayerRepository.js';
import { resolveAiConsent } from '../multiplayer/aiConsentResolvers.js';
import { approveRound, closeStaleNegotiations, counterRound, rejectRound } from './peaceNegotiationService.js';

// AI drzave u pregovorima o miru (REQ-SW-609): na kraju poteza odgovaraju istim protokolom kao igrac.
// Prihvata ako premijer prihvata uslove (isto pravilo kao predlog mira, REQ-SW-574); ako odbija samo zbog
// tereta (teritorija, novac, razoruzanje), a mir mu odgovara, salje kontra-ponudu bez tih tereta.

function decide(simulationId, stateId, warId, body) {
  return resolveAiConsent(simulationId, { kind: 'peace_agreement', payload: { warId, body } }, stateId);
}

async function aiParticipantIds(simulationId, warId, stateId) {
  const owners = await listWarParticipantOwners(simulationId, warId);
  return owners.filter((owner) => owner.stateId === Number(stateId)).map((owner) => owner.participantId);
}

// Odgovor jedne AI drzave: { action: 'accept' | 'reject' | 'counter', reason, body? }.
async function decideAiRound(simulationId, negotiation, round, stateId) {
  const verdict = await decide(simulationId, stateId, negotiation.warId, round.body);
  if (verdict.accept) return { action: 'accept', reason: verdict.reason };
  if (!canCounterRound(round)) return { action: 'reject', reason: verdict.reason };
  const participantIds = await aiParticipantIds(simulationId, negotiation.warId, stateId);
  const counter = buildAiCounterBody(round.body, { aiStateId: stateId, participantIds });
  if (!counter) return { action: 'reject', reason: verdict.reason };
  const own = await decide(simulationId, stateId, negotiation.warId, counter);
  return own.accept ? { action: 'counter', reason: verdict.reason, body: counter } : { action: 'reject', reason: verdict.reason };
}

async function resolveNegotiation(simulationId, negotiation, names) {
  const round = currentRound(negotiation);
  if (!round || round.status !== 'pending') return null;
  const waiting = round.requiredAiStateIds.filter((id) => !round.aiApprovedStateIds.includes(id));
  let current = round;
  for (const stateId of waiting) {
    const name = names.get(stateId) ?? `Drzava ${stateId}`;
    const decision = await decideAiRound(simulationId, negotiation, current, stateId);
    if (decision.action === 'reject') {
      await rejectRound(simulationId, negotiation, current, `AI drzava ${name} odbija: ${decision.reason}.`);
      return { negotiationId: negotiation.id, stateId, action: 'reject' };
    }
    if (decision.action === 'counter') {
      await counterRound(simulationId, negotiation, current, {
        body: decision.body, sender: { playerId: null, stateId }, note: `${name} odbija uslove (${decision.reason}) i salje kontra-ponudu.`
      });
      return { negotiationId: negotiation.id, stateId, action: 'counter' };
    }
    await approveRound(simulationId, negotiation, current, { stateId });
    current = { ...current, aiApprovedStateIds: [...current.aiApprovedStateIds, stateId] };
  }
  return waiting.length ? { negotiationId: negotiation.id, action: 'accept' } : null;
}

// Faza obracuna poteza: zastarjeli pregovori se zatvaraju, AI drzave odgovaraju na runde koje cekaju njih.
async function applyPeaceNegotiationTurn(simulationId) {
  const stale = await closeStaleNegotiations(simulationId);
  const open = await listOpenNegotiations(simulationId);
  if (!open.length) return { stale, answered: [] };
  const names = await mapStateNames(simulationId);
  const answered = [];
  for (const negotiation of open) {
    const result = await resolveNegotiation(simulationId, negotiation, names);
    if (result) answered.push(result);
  }
  return { stale, answered };
}

export { applyPeaceNegotiationTurn, decideAiRound };

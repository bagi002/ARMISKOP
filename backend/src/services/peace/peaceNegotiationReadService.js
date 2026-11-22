import { describeNegotiationActions } from '../../../../shared/peace/negotiationPolicy.js';
import { listOpenNegotiations, listWarNegotiations } from '../../repositories/peace/peaceNegotiationRepository.js';
import { mapStateNames } from '../../repositories/simulationPlayerRepository.js';

// Citanje pregovora o miru (REQ-SW-609): imena drzava i radnje izabranog igraca.
function presentNegotiation(negotiation, names, playerId) {
  return {
    ...negotiation,
    rounds: negotiation.rounds.map((round) => ({
      ...round,
      senderStateName: names.get(round.senderStateId) ?? `Drzava ${round.senderStateId}`,
      requiredAiStates: round.requiredAiStateIds.map((id) => ({ id, name: names.get(id) ?? `Drzava ${id}`, approved: round.aiApprovedStateIds.includes(id) }))
    })),
    actions: describeNegotiationActions(negotiation, playerId)
  };
}

async function listNegotiationsForWar(simulationId, warId, playerId = null) {
  const [negotiations, names] = await Promise.all([listWarNegotiations(simulationId, warId), mapStateNames(simulationId)]);
  return negotiations.map((negotiation) => presentNegotiation(negotiation, names, playerId));
}

// Broj otvorenih pregovora koji cekaju odgovor igraca (Srediste, REQ-SW-609).
async function countNegotiationsAwaitingPlayer(simulationId, playerId) {
  const open = await listOpenNegotiations(simulationId);
  return open.filter((negotiation) => describeNegotiationActions(negotiation, playerId).awaitingMe).length;
}

export { countNegotiationsAwaitingPlayer, listNegotiationsForWar, presentNegotiation };

import { describeNegotiationActions } from '../../../../shared/peace/negotiationPolicy.js';
import { listStatePendingDecisions } from '../../repositories/government/pendingDecisionRepository.js';
import { listOpenNegotiations } from '../../repositories/peace/peaceNegotiationRepository.js';
import { canViewStatePrivate } from './statePrivateAccess.js';

// Odluke koje su diplomatija i kada ih ne vodi ministar spoljnih poslova.
const DIPLOMACY_KINDS = new Set(['declare_war', 'join_war', 'peace_offer']);

const COUNTERPART_FIELDS = [
  'lenderId', 'borrowerId', 'fromStateId', 'targetId', 'friendId', 'republicId', 'confederationId', 'memberId'
];

// Druga strana odluke, za oznaku u redu drzave; payload nosi i id same drzave.
function presentDecision(stateId, { id, kind, summary, expiresTurn, payload }) {
  const counterpartId = COUNTERPART_FIELDS
    .map((field) => Number(payload?.[field]) || null)
    .find((value) => value !== null && value !== stateId) ?? null;
  return { id, kind, summary, expiresTurn, counterpartId, amount: Number(payload?.amount) || null };
}

async function listAwaitingNegotiations(simulationId, wars, player) {
  if (!player?.id || !wars.length) return [];
  const warNames = new Map(wars.map((war) => [war.warId, war.name]));
  return (await listOpenNegotiations(simulationId))
    .filter((entry) => warNames.has(entry.warId) && describeNegotiationActions(entry, player.id).awaitingMe)
    .map((entry) => ({ id: entry.id, warId: entry.warId, warName: warNames.get(entry.warId) }));
}

// Sta ceka odgovor drzave osim ponuda (REQ-SW-680); null za tudju drzavu.
async function loadRelationsAwaiting(simulationId, stateId, wars, player) {
  if (!(await canViewStatePrivate(simulationId, stateId, player))) return null;
  const { pending } = await listStatePendingDecisions(stateId);
  return {
    decisions: pending
      .filter((entry) => entry.post === 'foreign' || DIPLOMACY_KINDS.has(entry.kind))
      .map((entry) => presentDecision(stateId, entry)),
    negotiations: await listAwaitingNegotiations(simulationId, wars, player)
  };
}

export { loadRelationsAwaiting };

import { describeRightsDemand, planMemberRightsDemand } from '../../../../shared/confederation/index.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { loadRightsDemandAvailability } from './rightsDemandAvailability.js';

async function planRightsDemand(world, membership, params) {
  const availability = await loadRightsDemandAvailability(world.simulationId, world.stateId);
  if (!availability.window) return { action: null, reason: availability.reason, pendingWindow: availability.pendingWindow };
  if (!params) return { action: null };
  if (availability.member.playerId !== null) return { action: null, reason: 'Igrač bira uslove predloga.' };
  const rules = await findMemberRules(world.simulationId, world.stateId);
  const plan = planMemberRightsDemand({
    membership: { ...membership, ...rules },
    rules,
    desiredContributionPercent: params.contributionPercent,
    relation: availability.member.relation
  });
  return { ...plan, window: availability.window };
}

async function sendAiRightsDemand(simulationId, memberId, { membership, request }) {
  return withTransaction(async () => {
    const { member, window } = await loadRightsDemandAvailability(simulationId, memberId);
    if (!window || member.playerId !== null || member.confederationId !== membership.confederationId) return null;
    const { confederationId, confederationName, memberName, turnNumber } = member;
    return createPendingDecision({
      simulationId,
      stateId: confederationId,
      post: 'foreign',
      optionKey: 'foreign.consent',
      kind: 'confederation_rights_demand',
      payload: {
        memberId, memberName, confederationName, rightsWindow: window,
        contributionPercent: request.contributionPercent,
        rules: request.rules,
        currentContributionPercent: member.contributionPercent
      },
      summary: `${memberName} traži od ${confederationName} ${describeRightsDemand(request)}.`,
      visibleTurn: turnNumber
    });
  });
}

export { planRightsDemand, sendAiRightsDemand };

import { all } from '../../config/database.js';
import { isRightsDemandPulse } from '../../../../shared/confederation/index.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findPendingDecision } from '../../repositories/government/pendingDecisionRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { parsePositiveInteger } from '../simulationStatePayload.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { conflictError } from '../warErrors.js';
import { loadRightsDemandAvailability } from './rightsDemandAvailability.js';
import { previewMemberConcession } from './rightsDemandPreview.js';

async function createProposal(simulationId, memberId, { member, window }) {
  const rules = await findMemberRules(simulationId, memberId);
  const { confederationId, confederationName, contributionPercent, memberName, turnNumber } = member;
  const offerPreview = await previewMemberConcession(simulationId, { confederationId, memberId, relation: member.relation });
  const id = await createPendingDecision({
    simulationId,
    stateId: memberId,
    post: 'foreign',
    optionKey: 'foreign.confederation',
    kind: 'confederation_rights_propose',
    payload: {
      confederationId, confederationName, memberId, memberName, contributionPercent, rules, rightsWindow: window,
      currentContributionPercent: contributionPercent,
      currentRules: rules,
      offerPreview
    },
    summary: `Predloži uslove ka ${confederationName} (${window === 'regular' ? 'godišnji' : 'vanredni'} pregovor).`,
    visibleTurn: turnNumber
  });
  return findPendingDecision(simulationId, id);
}

async function openPlayerRightsProposal(simulationIdValue, memberIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const memberId = parsePositiveInteger(memberIdValue, 'ID članice');
  return runExclusive(() => withTransaction(async () => {
    const availability = await loadRightsDemandAvailability(simulationId, memberId);
    if (availability.draftId) return findPendingDecision(simulationId, availability.draftId);
    if (!availability.window) throw conflictError(availability.reason, 'confederation_rights_window_closed');
    return createProposal(simulationId, memberId, availability);
  }));
}

async function createPlayerRightsProposals(simulationId) {
  const [calendar] = await all(
    'SELECT start_year AS startYear, current_year AS currentYear, current_month AS currentMonth FROM simulations WHERE id = ?;',
    [simulationId]
  );
  if (!calendar || !isRightsDemandPulse(calendar)) return 0;
  const members = await all(
    `SELECT m.member_state_id AS id FROM simulation_confederation_members m
     JOIN simulation_states s ON s.id = m.member_state_id AND s.player_id IS NOT NULL
     WHERE m.simulation_id = ?;`,
    [simulationId]
  );
  let created = 0;
  for (const { id } of members) {
    await withTransaction(async () => {
      const availability = await loadRightsDemandAvailability(simulationId, id);
      if (availability.window !== 'regular') return;
      await createProposal(simulationId, id, availability);
      created += 1;
    });
  }
  return created;
}

export { createPlayerRightsProposals, openPlayerRightsProposal };

import { all } from '../../config/database.js';
import { isRightsDemandPulse } from '../../../../shared/confederation/index.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';

// Dvogodisnji puls: igrac-clanica dobija depesu da predlozi uslove KF (REQ-SW-662).

async function listPlayerMembers(simulationId) {
  const rows = await all(
    `SELECT m.member_state_id AS member_id, m.confederation_state_id AS confederation_id,
            m.contribution_percent, mem.name AS member_name, kf.name AS confederation_name
       FROM simulation_confederation_members m
       INNER JOIN simulation_states mem ON mem.id = m.member_state_id
       INNER JOIN simulation_states kf ON kf.id = m.confederation_state_id
      WHERE m.simulation_id = ?
        AND mem.player_id IS NOT NULL
        AND mem.absorbed_into_state_id IS NULL
        AND kf.absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  return rows.map((row) => ({
    memberId: Number(row.member_id),
    confederationId: Number(row.confederation_id),
    contributionPercent: Number(row.contribution_percent) || 0,
    memberName: row.member_name,
    confederationName: row.confederation_name
  }));
}

async function hasOpenRightsMail(simulationId, memberId) {
  const [propose, demand] = await Promise.all([
    listOpenDecisionsByKind(simulationId, 'confederation_rights_propose'),
    listOpenDecisionsByKind(simulationId, 'confederation_rights_demand')
  ]);
  return propose.some((decision) => Number(decision.stateId) === memberId)
    || demand.some((decision) => Number(decision.payload?.memberId) === memberId);
}

async function createPlayerRightsProposals(simulationId) {
  const [calendar] = await all(
    'SELECT start_year, current_year, current_month FROM simulations WHERE id = ?;',
    [simulationId]
  );
  if (!calendar || !isRightsDemandPulse({
    startYear: Number(calendar.start_year),
    currentYear: Number(calendar.current_year),
    currentMonth: Number(calendar.current_month)
  })) return 0;

  const turnNumber = await findSimulationTurnNumber(simulationId);
  const members = await listPlayerMembers(simulationId);
  let created = 0;
  for (const member of members) {
    if (await hasOpenRightsMail(simulationId, member.memberId)) continue;
    const rules = await findMemberRules(simulationId, member.memberId);
    await withTransaction(() => createPendingDecision({
      simulationId,
      stateId: member.memberId,
      post: 'foreign',
      optionKey: 'foreign.confederation',
      kind: 'confederation_rights_propose',
      payload: {
        confederationId: member.confederationId,
        confederationName: member.confederationName,
        memberId: member.memberId,
        memberName: member.memberName,
        currentContributionPercent: member.contributionPercent,
        contributionPercent: member.contributionPercent,
        currentRules: rules,
        rules
      },
      summary: `Predlozi uslove ka ${member.confederationName} (dvogodisnji pregovor).`,
      visibleTurn: turnNumber
    }));
    created += 1;
  }
  return created;
}

export { createPlayerRightsProposals };

import { describeUniversityControl, isConfederationPolicyPulse } from '../../../../shared/confederation/index.js';
import { resolveConcession } from '../../../../shared/confederation/concessionGainPolicy.js';
import { planConfederationPolicyGrants } from '../../../../shared/confederation/confederationPolicy.js';
import { all, run } from '../../config/database.js';
import { updateConfederationContribution } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadMemberStrengths } from '../../repositories/confederation/memberStrengthRepository.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadConfederationPolicy } from './confederationPolicyService.js';
import { settleConcession } from './concessionGainService.js';
import { applyContributionStanceDrift } from './memberStanceService.js';

// Samoinicijativni ustupci AI KF po politici iz scenarija (REQ-SW-850): januar svake druge godine, prije
// zahtjeva republika, "selective" daje jakim clanicama, a "broad" svim clanicama nizi doprinos i stepen
// autonomije univerziteta. Najvise jednom po clanici i pulsu (ref_key dogadjaja odnosa).

async function listAiConfederationMembers(simulationId) {
  return all(
    `SELECT m.confederation_state_id AS confederationId, m.member_state_id AS memberId, p.name AS memberName,
            m.contribution_percent AS contributionPercent, m.university_control AS universityControl
       FROM simulation_confederation_members m
       JOIN simulation_states p ON p.id = m.member_state_id AND p.absorbed_into_state_id IS NULL
       JOIN simulation_states k ON k.id = m.confederation_state_id AND k.absorbed_into_state_id IS NULL AND k.player_id IS NULL
      WHERE m.simulation_id = ?;`,
    [simulationId]
  );
}

function describeGrant(grant, member) {
  const parts = [];
  if (grant.contributionPercent !== undefined) parts.push(`doprinos ${member.contributionPercent}% -> ${grant.contributionPercent}%`);
  if (grant.universityControl) parts.push(describeUniversityControl(grant.universityControl).short);
  return parts.join(', ');
}

async function applyGrant(simulationId, { confederationId, member, grant, policy, calendar }) {
  return withTransaction(async () => {
    const before = await findMemberRules(simulationId, member.memberId);
    const after = { ...before, contributionPercent: grant.contributionPercent ?? before.contributionPercent, universityControl: grant.universityControl ?? before.universityControl };
    const { relationDelta } = resolveConcession(before, after, { balance: before.concessionBalance, isDemanded: true });
    const done = await applyDiplomacyEvent(simulationId, {
      kind: 'confederation_policy_grant',
      stateAId: confederationId,
      stateBId: member.memberId,
      relationDelta,
      turn: calendar.turnNumber,
      note: `Ustupak po politici KF (${policy.label}): ${describeGrant(grant, member)}`,
      refKey: `kf-policy-grant:${confederationId}:${member.memberId}:${calendar.year}`
    });
    if (!done) return false;
    await settleConcession(simulationId, member.memberId, before, { isDemanded: true, after });
    if (grant.contributionPercent !== undefined) {
      await updateConfederationContribution(simulationId, member.memberId, grant.contributionPercent);
      await applyContributionStanceDrift(simulationId, member.memberId, member.contributionPercent, grant.contributionPercent);
    }
    if (grant.universityControl) {
      await run(
        'UPDATE simulation_confederation_members SET university_control = ? WHERE simulation_id = ? AND member_state_id = ?;',
        [grant.universityControl, simulationId, member.memberId]
      );
    }
    return true;
  });
}

async function applyConfederationPolicyGrants(simulationId) {
  const [calendar] = await all(
    `SELECT start_year AS startYear, current_year AS currentYear, current_month AS currentMonth, turn_number AS turnNumber
       FROM simulations WHERE id = ?;`,
    [simulationId]
  );
  if (!calendar || !isConfederationPolicyPulse(calendar)) return [];
  const byConfederation = new Map();
  for (const row of await listAiConfederationMembers(simulationId)) {
    byConfederation.set(row.confederationId, [...(byConfederation.get(row.confederationId) ?? []), row]);
  }
  const applied = [];
  for (const [confederationId, rows] of byConfederation) {
    const policy = await loadConfederationPolicy(simulationId, confederationId);
    if (!policy.grant) continue;
    const strengths = await loadMemberStrengths(simulationId, confederationId);
    const members = rows.map((row) => ({ ...row, strength: strengths.get(row.memberId) ?? null }));
    for (const grant of planConfederationPolicyGrants(policy, members)) {
      const member = members.find((entry) => entry.memberId === grant.memberId);
      const context = { confederationId, member, grant, policy, calendar: { turnNumber: calendar.turnNumber, year: calendar.currentYear } };
      if (await applyGrant(simulationId, context)) applied.push({ confederationId, ...grant });
    }
  }
  return applied;
}

export { applyConfederationPolicyGrants };

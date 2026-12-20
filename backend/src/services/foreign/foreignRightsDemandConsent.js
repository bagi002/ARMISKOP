import { decideRightsDemand } from '../../../../shared/confederation/index.js';
import { all } from '../../config/database.js';
import { countStateSoldiers, listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { countStateWeapons } from '../../repositories/confederation/memberWeaponLimitRepository.js';
import { loadMemberStrengths } from '../../repositories/confederation/memberStanceScheduleRepository.js';
import { loadConfederationPolicy } from '../confederation/confederationPolicyService.js';

// Odluka AI KF o zahtjevu republike (REQ-SW-614 / REQ-SW-745) uz politiku ustupaka iz scenarija (REQ-SW-849).

async function loadLeaveRelation(simulationId, stateId) {
  const rows = await all(
    `SELECT params_json FROM simulation_mandates
     WHERE simulation_id = ? AND state_id = ? AND post = 'foreign' AND option_key = 'foreign.confederation' AND enabled = 1
     LIMIT 1;`,
    [simulationId, stateId]
  );
  if (!rows.length) return undefined;
  try {
    const parsed = JSON.parse(rows[0].params_json || '{}');
    return parsed.leaveRelation != null ? Number(parsed.leaveRelation) : undefined;
  } catch {
    return undefined;
  }
}

function currentRulesOf(demander) {
  if (!demander) return null;
  const { unAllowed, armyAllowed, armyLimit, weaponLimits, universityControl, foreignAutonomy } = demander;
  return { unAllowed, armyAllowed, armyLimit, weaponLimits, universityControl, foreignAutonomy };
}

// Ulaz odluke KF bez samog zahtjeva; isti za stvarni zahtjev i pregled ponude igracu (REQ-SW-1311).
async function loadRightsDemandInput(simulationId, confederationId, memberId, relationOf) {
  const members = await listConfederationRules(simulationId, confederationId);
  const demander = members.find((entry) => entry.stateId === Number(memberId));
  const strengths = await loadMemberStrengths(simulationId, confederationId);
  return {
    relation: relationOf(confederationId, Number(memberId)),
    currentContribution: demander?.contributionPercent,
    memberIndependence: demander?.independence,
    memberIndependenceDesire: demander?.independenceDesire,
    memberPowerBias: demander?.powerBias,
    memberStrength: strengths.get(Number(memberId)),
    // Velicina ustupka: trenutna prava clanice i vojska KF (REQ-SW-744).
    currentRules: currentRulesOf(demander),
    confederationSoldiers: await countStateSoldiers(simulationId, confederationId),
    confederationWeapons: await countStateWeapons(simulationId, confederationId),
    memberStances: members,
    leaveRelation: await loadLeaveRelation(simulationId, confederationId),
    policy: await loadConfederationPolicy(simulationId, confederationId)
  };
}

async function decideRightsDemandConsent(simulationId, decision, params, relationOf) {
  const payload = decision.payload;
  const input = await loadRightsDemandInput(simulationId, decision.stateId, payload.memberId, relationOf);
  return decideRightsDemand({
    ...input,
    request: payload,
    currentContribution: input.currentContribution ?? payload.currentContributionPercent
  }, params);
}

export { decideRightsDemandConsent, loadRightsDemandInput };

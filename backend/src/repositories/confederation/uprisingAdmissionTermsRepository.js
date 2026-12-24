import { all, run } from '../../config/database.js';
import { finalizeUnMembershipRequest } from '../simulationUnMembershipDecisionRepository.js';
import { removeUnMembership } from '../simulationUnMembershipExitRepository.js';
import { findSimulationTimeline } from '../simulationUnSharedRepository.js';
import { findMemberRules, saveMemberRules } from './confederationRulesRepository.js';
import { countStateWeapons } from './memberWeaponLimitRepository.js';
import { saveMemberStanceSchedule } from './memberStanceScheduleRepository.js';

// Uslovi prijema ustanicke drzave (REQ-SW-837): konfederacija je prima da zadrzi kontrolu nad teritorijom,
// pa ne vaze pravila za stranu drzavu. Doprinos bar prosjek clanica, bez UN, vojska i tesko naoruzanje
// zamrznuti na zateceno stanje (rast samo uz odobrenje KF) i federalni univerziteti. Ustanici i dalje zele nezavisnost.
const HEAVY_CATEGORIES = Object.freeze(['armored_vehicles', 'artillery', 'pvo', 'tanks', 'helicopters', 'aircraft']);
const ADMISSION_POWER_BIAS = -30;
const ADMISSION_INDEPENDENCE_DESIRE = 80;
const MIN_CONTRIBUTION = 30;

async function averageMemberContribution(simulationId, confederationStateId, memberStateId) {
  const [row] = await all(
    `SELECT AVG(contribution_percent) AS average FROM simulation_confederation_members
     WHERE simulation_id = ? AND confederation_state_id = ? AND member_state_id <> ?;`,
    [simulationId, confederationStateId, memberStateId]
  );
  return Number(row?.average) || 0;
}

async function countSoldiers(simulationId, stateId) {
  const [row] = await all(
    `SELECT COALESCE(SUM(g.personnel), 0) AS soldiers FROM simulation_army_groups g
     INNER JOIN simulation_armies a ON a.id = g.army_id WHERE a.simulation_id = ? AND a.state_id = ?;`,
    [simulationId, stateId]
  );
  return Number(row?.soldiers) || 0;
}

async function leaveUn(simulationId, stateId) {
  const timeline = await findSimulationTimeline(simulationId);
  const requests = await all(
    "SELECT id, state_id FROM simulation_un_membership_requests WHERE simulation_id = ? AND state_id = ? AND status = 'pending';",
    [simulationId, stateId]
  );
  for (const request of requests) await finalizeUnMembershipRequest(simulationId, request, 'declined', timeline);
  await removeUnMembership(simulationId, stateId, 'withdrawal', timeline);
}

async function applyUprisingAdmissionTerms(simulationId, confederationStateId, memberStateId, offeredContribution) {
  const contribution = Math.round(Math.max(Number(offeredContribution) || 0, MIN_CONTRIBUTION,
    await averageMemberContribution(simulationId, confederationStateId, memberStateId)));
  await run(
    'UPDATE simulation_confederation_members SET contribution_percent = ? WHERE simulation_id = ? AND confederation_state_id = ? AND member_state_id = ?;',
    [contribution, simulationId, confederationStateId, memberStateId]
  );
  const membership = await findMemberRules(simulationId, memberStateId);
  const weapons = await countStateWeapons(simulationId, memberStateId);
  const rules = {
    unAllowed: false,
    armyAllowed: true,
    armyLimit: Math.max(100, await countSoldiers(simulationId, memberStateId)),
    weaponLimits: Object.fromEntries(HEAVY_CATEGORIES.map((category) => [category, Number(weapons[category] ?? 0)])),
    universityControl: 'federal',
    powerFocus: 'republic',
    independence: membership?.independence,
    powerBias: ADMISSION_POWER_BIAS,
    independenceDesire: ADMISSION_INDEPENDENCE_DESIRE
  };
  await saveMemberRules(simulationId, confederationStateId, memberStateId, rules);
  // Trajni stav: ustanicka drzava ostaje naklonjena sebi i zeli nezavisnost (REQ-SW-837).
  const [calendar] = await all('SELECT current_year FROM simulations WHERE id = ?;', [simulationId]);
  await saveMemberStanceSchedule(simulationId, memberStateId, [{
    fromYear: Number(calendar?.current_year) || 0, toYear: null, powerBias: ADMISSION_POWER_BIAS,
    independenceDesire: ADMISSION_INDEPENDENCE_DESIRE, note: 'Težnja ka nezavisnosti ustanika'
  }]);
  await leaveUn(simulationId, memberStateId);
  return { contribution, rules };
}

export { applyUprisingAdmissionTerms };

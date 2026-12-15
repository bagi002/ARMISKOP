import { relationPair } from '../../../../shared/diplomacy/index.js';
import { all } from '../../config/database.js';
import { applyDiplomacyEvent } from '../diplomacy/relationRepository.js';
import { finalizeUnMembershipRequest } from '../simulationUnMembershipDecisionRepository.js';
import { removeUnMembership } from '../simulationUnMembershipExitRepository.js';
import { findSimulationTimeline } from '../simulationUnSharedRepository.js';
import { findMemberRules, saveMemberRules } from './confederationRulesRepository.js';
import { HEAVY_CATEGORIES, disarmReintegratedRepublic } from './reintegrationDisarmRepository.js';

const REINTEGRATION_ARMY_LIMIT = 500;
const REINTEGRATION_INDEPENDENCE_MIN = 90;
const REINTEGRATION_POWER_BIAS_MAX = -40;
const REINTEGRATION_RELATION_MAX = -70;

async function applyReintegrationTerms({ id, simulationId, confederationStateId, republicStateId }) {
  const membership = await findMemberRules(simulationId, republicStateId);
  if (membership?.confederationStateId !== confederationStateId) {
    throw new Error('Uslovi mira zahtijevaju obnovljeno članstvo republike.');
  }
  // Uslovi mira definisu ogranicenja (REQ-SW-836): mala vojska bez teskog naoruzanja, federalni univerziteti.
  const armyLimit = Math.min(membership.armyLimit ?? Infinity, REINTEGRATION_ARMY_LIMIT);
  await saveMemberRules(simulationId, confederationStateId, republicStateId, {
    unAllowed: false,
    armyAllowed: true,
    armyLimit,
    weaponLimits: Object.fromEntries(HEAVY_CATEGORIES.map((category) => [category, 0])),
    universityControl: 'federal',
    powerFocus: membership.powerFocus,
    independence: membership.independence,
    powerBias: Math.min(membership.powerBias, REINTEGRATION_POWER_BIAS_MAX),
    independenceDesire: Math.max(membership.independenceDesire, REINTEGRATION_INDEPENDENCE_MIN)
  });
  await disarmReintegratedRepublic(simulationId, republicStateId, confederationStateId, armyLimit);

  const timeline = await findSimulationTimeline(simulationId);
  const requests = await all(
    "SELECT id, state_id FROM simulation_un_membership_requests WHERE simulation_id = ? AND state_id = ? AND status = 'pending';",
    [simulationId, republicStateId]
  );
  for (const request of requests) {
    await finalizeUnMembershipRequest(simulationId, request, 'declined', timeline);
  }
  await removeUnMembership(simulationId, republicStateId, 'withdrawal', timeline);

  const [a, b] = relationPair(confederationStateId, republicStateId);
  const [relation] = await all(
    'SELECT value FROM simulation_relations WHERE simulation_id = ? AND state_a_id = ? AND state_b_id = ?;',
    [simulationId, a, b]
  );
  const relationDelta = REINTEGRATION_RELATION_MAX - (relation?.value ?? 0);
  if (relationDelta < 0) {
    await applyDiplomacyEvent(simulationId, {
      kind: 'secession_reintegration',
      stateAId: republicStateId,
      stateBId: confederationStateId,
      relationDelta,
      note: 'Prisilni povratak republike u konfederaciju.',
      refKey: `secession:${id}:reintegration`
    });
  }
}

export { applyReintegrationTerms };

import { renderChronicleStory } from '../../chronicle/chronicleTemplates.js';
import { loadConfederationMembers } from '../../repositories/confederationMembershipRepository.js';
import { listChronicleEventsByType } from '../../repositories/simulationChronicleRepository.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { loadHiddenExileIds } from '../../repositories/exile/exileVisibilityRepository.js';
import { buildHomeMatcher } from './homeStoryMatcher.js';

// Događaji države na grafikonu „Razvoj države“ (REQ-SW-1424): rat, mir, promjena teritorije i nova vlada.
const KIND_BY_TYPE = {
  war_start: 'war', war_joined: 'war', ceasefire_end: 'war',
  war_end: 'peace', peace: 'peace', ceasefire: 'peace', war_exit: 'peace',
  territory_change: 'territory', city_occupied: 'territory', city_liberated: 'territory',
  government_formed: 'government', government_reshuffled: 'government'
};

async function getStateMilestones(simulationIdValue, stateIdValue, viewer = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID države');
  if ((await loadHiddenExileIds(simulationId, viewer.playerId ?? null)).has(stateId)) return [];
  const members = (await loadConfederationMembers(simulationId)).get(stateId) ?? [];
  const isMine = await buildHomeMatcher([stateId, ...members]);
  const isGovernmentOfState = (story) => story.links.some((link) => link.kind === 'state' && Number(link.id) === stateId);
  return (await listChronicleEventsByType(simulationId, Object.keys(KIND_BY_TYPE))).flatMap((event) => {
    const story = renderChronicleStory(event, simulationId, event.turnNumber);
    const kind = KIND_BY_TYPE[event.type];
    // Vlada članice nije vlada konfederacije; ratovi i teritorija članica jesu zajednički.
    const belongs = kind === 'government' ? story && isGovernmentOfState(story) : story?.links.some(isMine);
    return belongs ? [{ key: event.key, turnNumber: event.turnNumber, kind, title: story.title }] : [];
  });
}

export { getStateMilestones };

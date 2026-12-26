import { renderChronicleStory } from '../../chronicle/chronicleTemplates.js';
import { loadConfederationMembers } from '../../repositories/confederationMembershipRepository.js';
import { listChronicleEventsByType } from '../../repositories/simulationChronicleRepository.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { loadHiddenExileIds } from '../../repositories/exile/exileVisibilityRepository.js';
import { buildHomeMatcher } from './homeStoryMatcher.js';

// Događaji države na grafikonu „Razvoj države“ (REQ-SW-1424, REQ-SW-1480): rat, mir, prekretnice države, teritorija i vlada.
const KIND_BY_TYPE = {
  war_start: 'war', war_joined: 'war', ceasefire_end: 'war', uprising: 'war',
  war_end: 'peace', peace: 'peace', ceasefire: 'peace', war_exit: 'peace',
  independence_vote: 'state', state_unification: 'state', confederation_founded: 'state', confederation_joined: 'state',
  confederation_left: 'state', confederation_dissolved: 'state', state_renamed: 'state', capital_moved: 'state',
  un_sanctions: 'state', un_sanctions_lifted: 'state',
  territory_change: 'territory', city_occupied: 'territory', city_liberated: 'territory',
  government_formed: 'government', government_reshuffled: 'government', government_exile: 'government'
};
// Kratak natpis na grafikonu; puni naslov iz Hronike je u opisu poteza.
const LABEL_BY_TYPE = {
  war_start: 'Početak rata', war_joined: 'Ulazak u rat', ceasefire_end: 'Kraj primirja', uprising: 'Ustanak',
  war_end: 'Kraj rata', peace: 'Mir', ceasefire: 'Primirje', war_exit: 'Izlazak iz rata',
  independence_vote: 'Glasanje', state_unification: 'Ujedinjenje', confederation_founded: 'Savez', confederation_joined: 'U savezu',
  confederation_left: 'Van saveza', confederation_dissolved: 'Kraj saveza', state_renamed: 'Novo ime', capital_moved: 'Prijestonica',
  un_sanctions: 'Sankcije UN', un_sanctions_lifted: 'Kraj sankcija', city_occupied: 'Pad grada', city_liberated: 'Oslobođenje',
  government_formed: 'Nova vlada', government_reshuffled: 'Rekonstrukcija', government_exile: 'Egzil'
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
    return belongs ? [{ key: event.key, turnNumber: event.turnNumber, kind, title: story.title, label: LABEL_BY_TYPE[event.type] ?? null }] : [];
  });
}

export { getStateMilestones };

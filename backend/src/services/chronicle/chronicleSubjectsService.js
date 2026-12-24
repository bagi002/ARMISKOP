import { listExistingStateIds, listWarSubjects } from '../../repositories/simulationChronicleSubjectsRepository.js';

const idsOf = (links) => [...new Set(links.map(Number).filter(Number.isInteger))];

// Predmeti vijesti u trenutku čitanja (REQ-SW-1455). Ne upisuju se u izdanje, koje je isto za sve igrače, a bez njih se list
// i dalje čita, samo bez izdvajanja po ratu i bez radnje.
async function buildEditionSubjects(simulationId, edition, stories, currentTurn) {
  const links = stories.flatMap((story) => story.links ?? []);
  try {
    return {
      isCurrent: edition.turnNumber === currentTurn,
      wars: await listWarSubjects(simulationId, idsOf([
        ...links.filter((link) => link.kind === 'war').map((link) => link.id),
        ...links.filter((link) => link.kind === 'battle').map((link) => link.warId)
      ])),
      stateIds: await listExistingStateIds(simulationId, idsOf(links.filter((link) => link.kind === 'state').map((link) => link.id)))
    };
  } catch (error) {
    console.error(`[ARMISKOP] Predmeti uz Hroniku nisu pročitani (simulacija ${simulationId}):`, error);
    return null;
  }
}

export { buildEditionSubjects };

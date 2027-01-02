import { chooseBranches } from '../../../../shared/science/index.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { updateScienceCenterBranch } from '../../repositories/science/scienceCenterRepository.js';
import { expectedResearch } from './scienceContext.js';

// Kad vlada vodi, granu svakog centra bira premijer po tome koliko sljedeći nivo vrijedi (REQ-SW-1617).
// Vlada vodi kad država koja plaća centar ima uključen mandat premijera za budžet ili ministra za ulaganje.
async function isGovernmentLed(stateId) {
  return (await loadMandateOptionState(stateId, 'premier.budget', 'premier')).enabled
    || (await loadMandateOptionState(stateId, 'education.invest', 'education')).enabled;
}

async function chooseGovernmentBranches(context) {
  const ledByState = new Map();
  const led = [];
  for (const center of context.centers) {
    if (!ledByState.has(center.upkeepStateId)) ledByState.set(center.upkeepStateId, await isGovernmentLed(center.upkeepStateId));
    if (ledByState.get(center.upkeepStateId)) led.push(center);
  }
  for (const ownerId of new Set(led.map((center) => center.ownerId))) {
    const technology = context.technology.get(ownerId) ?? {};
    const choice = chooseBranches({
      centers: led.filter((center) => center.ownerId === ownerId)
        .map((center) => ({ id: center.id, branch: center.branch, research: expectedResearch(center) })),
      technology: Object.fromEntries(Object.entries(technology).map(([key, value]) => [key, value.points])),
      population: context.population.get(ownerId) ?? 0,
      bestLevels: context.bestLevels,
      bases: await context.loadBases(ownerId)
    });
    for (const center of led.filter((entry) => entry.ownerId === ownerId)) {
      const branch = choice.get(center.id);
      if (branch === center.branch) continue;
      await updateScienceCenterBranch(center.id, branch);
      center.branch = branch;
    }
  }
}

export { chooseGovernmentBranches, isGovernmentLed };

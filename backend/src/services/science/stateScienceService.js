import { loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { buildStateScience } from './scienceReadService.js';

async function getStateScienceRecord(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  return buildStateScience(simulation.id, parsePositiveInteger(stateIdValue, 'ID države'));
}

export { getStateScienceRecord };

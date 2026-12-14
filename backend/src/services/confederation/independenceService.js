import { listOpenCrisesForConfederation } from '../../repositories/confederation/independenceCrisisRepository.js';
import { declareIndependence } from './independenceDeclareService.js';
import { respondIndependenceByDecision } from './independenceDecisionService.js';
import {
  respondIndependenceCrisis,
  respondIndependencePeacefully,
  respondIndependenceWithWar
} from './independenceRespondService.js';

async function listConfederationIndependenceCrises(simulationId, confederationStateId) {
  return listOpenCrisesForConfederation(simulationId, confederationStateId);
}

export {
  declareIndependence,
  listConfederationIndependenceCrises,
  respondIndependenceByDecision,
  respondIndependenceCrisis,
  respondIndependencePeacefully,
  respondIndependenceWithWar
};

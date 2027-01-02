import {
  declareIndependence,
  listConfederationIndependenceCrises,
  respondIndependenceCrisis
} from '../services/confederation/independenceService.js';
import { getIndependencePreview } from '../services/confederation/independencePreviewService.js';
import { createConfederationRepublic } from '../repositories/confederation/confederationRepublicRepository.js';
import { transferConfederationTerritory } from '../repositories/confederation/confederationTerritoryTransferRepository.js';
import { withTransaction } from '../repositories/simulationWarWriteHelpers.js';
import { WarError } from '../services/warErrors.js';
import { findSimulationById } from '../repositories/simulationRepository.js';

function respond(handler, status = 200) {
  return async (request, response) => {
    try {
      response.status(status).json({ data: await handler(request) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

const postDeclareIndependence = respond((request) =>
  declareIndependence(request.params.simulationId, request.params.stateId), 201);

const postIndependenceResponse = respond((request) =>
  respondIndependenceCrisis(request.params.simulationId, request.params.crisisId, request.body));

const getIndependenceCrises = respond((request) =>
  listConfederationIndependenceCrises(request.params.simulationId, request.params.stateId));

const getIndependenceExitPreview = respond((request) =>
  getIndependencePreview(request.params.simulationId, request.params.stateId));

const postFormRepublic = respond(async (request) => {
  const result = await withTransaction(() => createConfederationRepublic(
    request.params.simulationId,
    request.params.stateId,
    request.body ?? {}
  ));
  const simulation = await findSimulationById(request.params.simulationId);
  return { ...result, simulation };
}, 201);

const postTransferTerritory = respond(async (request) => {
  const result = await withTransaction(() => transferConfederationTerritory(
    request.params.simulationId,
    request.params.stateId,
    request.body ?? {}
  ));
  const simulation = await findSimulationById(request.params.simulationId);
  return { ...result, simulation };
}, 200);

export {
  getIndependenceCrises,
  getIndependenceExitPreview,
  postDeclareIndependence,
  postFormRepublic,
  postIndependenceResponse,
  postTransferTerritory
};

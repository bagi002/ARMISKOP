import { getAlliedDeployments, returnUnitFromAlly, sendUnitToAlly } from '../services/alliedDeployment/alliedDeploymentService.js';
import { fogMapLists } from '../services/maps/mapFogActionService.js';

// Jedinice poslate savezniku (REQ-SW-936..940); odgovor slanja i povratka nosi i jedinice mape kroz maglu rata.
function respond(handler, status = 200) {
  return async (request, response) => {
    try {
      const { simulationId, stateId, deploymentId } = request.params;
      const result = await handler(simulationId, stateId, deploymentId ?? request.body);
      response.status(status).json({ data: await fogMapLists(simulationId, request.multiplayer?.playerId ?? null, result) });
    } catch (error) {
      response.status(error.statusCode ?? 400).json({ message: error.message, code: error.code });
    }
  };
}

const getDeployments = respond(getAlliedDeployments);
const postDeployment = respond(sendUnitToAlly, 201);
const postDeploymentReturn = respond(returnUnitFromAlly);

export { getDeployments, postDeployment, postDeploymentReturn };

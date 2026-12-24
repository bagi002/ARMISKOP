import { fogMapLists } from '../services/maps/mapFogActionService.js';
import { cancelGroupOrderRecord, issueGroupOrderRecord, setArmyBaseCity } from '../services/movement/movementActionService.js';
import { previewGroupOrder } from '../services/movement/orderPreviewService.js';

// Naredjenja jedinicama na mapi i bazni grad vojske (REQ-SW-347, REQ-SW-352); jedinice kroz maglu rata (REQ-SW-616).
const viewerOf = (request) => request.multiplayer?.playerId ?? null;
function sendError(response, error) {
  response.status(error.statusCode ?? 400).json({ message: error.message, code: error.code });
}

async function postGroupOrder(request, response) {
  try {
    const { simulationId, armyId, groupId } = request.params;
    response.status(200).json({ data: await fogMapLists(simulationId, viewerOf(request), await issueGroupOrderRecord(simulationId, armyId, groupId, request.body)) });
  } catch (error) {
    sendError(response, error);
  }
}

async function getGroupOrderPreview(request, response) {
  try {
    const { simulationId, armyId, groupId } = request.params;
    response.status(200).json({ data: await previewGroupOrder(simulationId, armyId, groupId, request.query) });
  } catch (error) {
    sendError(response, error);
  }
}

async function deleteGroupOrder(request, response) {
  try {
    const { simulationId, armyId, groupId } = request.params;
    response.status(200).json({ data: await fogMapLists(simulationId, viewerOf(request), await cancelGroupOrderRecord(simulationId, armyId, groupId)) });
  } catch (error) {
    sendError(response, error);
  }
}

async function patchArmyBaseCity(request, response) {
  try {
    response.status(200).json({ data: await setArmyBaseCity(request.params.simulationId, request.params.armyId, request.body) });
  } catch (error) {
    sendError(response, error);
  }
}

export { deleteGroupOrder, getGroupOrderPreview, patchArmyBaseCity, postGroupOrder };

import {
  createCustomMap,
  deleteCustomMap,
  duplicateMap,
  findMapTemplate,
  listAllMaps,
  updateCustomMap
} from '../services/maps/mapLibraryService.js';

// Katalog mapa (REQ-SW-578) i moje mape iz editora (REQ-SW-585).
function respond(action, successStatus = 200) {
  return async (request, response) => {
    try {
      response.status(successStatus).json({ data: await action(request) });
    } catch (error) {
      response.status(error.statusCode ?? 400).json({ message: error.message, code: error.code });
    }
  };
}

const getMaps = respond(() => listAllMaps());
const getMap = respond((request) => findMapTemplate(request.params.mapId));
const postMap = respond((request) => createCustomMap(request.body), 201);
const putMap = respond((request) => updateCustomMap(request.params.mapId, request.body));
const deleteMap = respond((request) => deleteCustomMap(request.params.mapId));
const postDuplicate = respond((request) => duplicateMap(request.params.mapId), 201);

export { deleteMap, getMap, getMaps, postDuplicate, postMap, putMap };

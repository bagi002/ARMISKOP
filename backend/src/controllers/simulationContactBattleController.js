import {
  buildAirBaseRecord, getBattleRulesRecord, listAirBaseRecords, renameBattleRecord, updateBattleRulesRecord
} from '../services/battles/contactBattleActionService.js';
import { resolveWarErrorResponse } from '../services/warErrors.js';
import { fogMapLists } from '../services/maps/mapFogActionService.js';
import { runExclusive } from '../middleware/writeMutex.js';

// Pravila bitaka, vazduhoplovne baze i preimenovanje bitke (REQ-SW-353, REQ-SW-357, REQ-SW-358).
async function respondWith(response, status, work) {
  try {
    response.status(status).json({ data: await work() });
  } catch (error) {
    if (error.statusCode && !error.code) {
      response.status(error.statusCode).json({ message: error.message });
      return;
    }
    const { statusCode, body } = resolveWarErrorResponse(error);
    response.status(statusCode).json(body);
  }
}

const getBattleRules = (request, response) => respondWith(response, 200, () => getBattleRulesRecord(request.params.simulationId));
const putBattleRules = (request, response) => respondWith(response, 200, () => updateBattleRulesRecord(request.params.simulationId, request.body));
// Baze kroz maglu rata (REQ-SW-616); GET cita mapu (sinhronizacija gradova), pa ceka izmjene drugih zahtjeva.
const viewerOf = (request) => request.multiplayer?.playerId ?? null;
const getAirBases = (request, response) => respondWith(response, 200, () => runExclusive(async () => fogMapLists(
  request.params.simulationId, viewerOf(request), await listAirBaseRecords(request.params.simulationId)
)));
const postAirBase = (request, response) => respondWith(response, 201, async () => fogMapLists(
  request.params.simulationId, viewerOf(request), await buildAirBaseRecord(request.params.simulationId, request.body)
));
const patchBattle = (request, response) => respondWith(response, 200, () => renameBattleRecord(
  request.params.simulationId, request.params.warId, request.params.battleId, request.body
));

export { getAirBases, getBattleRules, patchBattle, postAirBase, putBattleRules };

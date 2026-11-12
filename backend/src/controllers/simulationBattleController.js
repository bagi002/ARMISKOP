import { concludeBattleRecord, getBattleDetailRecord, withdrawBattleUnitRecords } from '../services/simulationBattleService.js';
import { resolveWarErrorResponse } from '../services/warErrors.js';

async function respondWith(response, successStatus, work) {
  try {
    const data = await work();
    response.status(successStatus).json({ data });
  } catch (error) {
    const { statusCode, body } = resolveWarErrorResponse(error);
    response.status(statusCode).json(body);
  }
}

async function getBattleDetail(request, response) {
  await respondWith(response, 200, () =>
    getBattleDetailRecord(request.params.simulationId, request.params.warId, request.params.battleId)
  );
}

async function withdrawBattleUnits(request, response) {
  await respondWith(response, 200, () =>
    withdrawBattleUnitRecords(
      request.params.simulationId,
      request.params.warId,
      request.params.battleId,
      request.body
    )
  );
}

async function concludeBattle(request, response) {
  await respondWith(response, 200, () =>
    concludeBattleRecord(request.params.simulationId, request.params.warId, request.params.battleId, request.body)
  );
}

// Bitke nastaju susretom jedinica na mapi, a pojacanja dolaze kretanjem (REQ-SW-353, REQ-SW-359):
// wizard bitke i rucno pojacanje vise nemaju HTTP rute.
export { concludeBattle, getBattleDetail, withdrawBattleUnits };

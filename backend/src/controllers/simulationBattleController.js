import {
  addBattleReinforcementRecords,
  concludeBattleRecord,
  createBattleRecord,
  getBattleDetailRecord,
  withdrawBattleUnitRecords
} from '../services/simulationBattleService.js';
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

async function createBattle(request, response) {
  await respondWith(response, 201, () =>
    createBattleRecord(request.params.simulationId, request.params.warId, request.body)
  );
}

async function getBattleDetail(request, response) {
  await respondWith(response, 200, () =>
    getBattleDetailRecord(request.params.simulationId, request.params.warId, request.params.battleId)
  );
}

async function addBattleReinforcements(request, response) {
  await respondWith(response, 201, () =>
    addBattleReinforcementRecords(
      request.params.simulationId,
      request.params.warId,
      request.params.battleId,
      request.body
    )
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

export { addBattleReinforcements, concludeBattle, createBattle, getBattleDetail, withdrawBattleUnits };

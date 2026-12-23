import {
  addWarParticipantRecords,
  createPeaceAgreementRecord,
  createWarRecord,
  getWarDetailRecord,
  listWarRecords,
  previewWarRecord,
  updateWarRecord
} from '../services/simulationWarService.js';
import { resolveWarErrorResponse } from '../services/warErrors.js';

function sendWarError(response, error) {
  const { statusCode, body } = resolveWarErrorResponse(error);
  response.status(statusCode).json(body);
}

async function respondWith(response, successStatus, work) {
  try {
    const data = await work();
    response.status(successStatus).json({ data });
  } catch (error) {
    sendWarError(response, error);
  }
}

async function listWars(request, response) {
  await respondWith(response, 200, () => listWarRecords(request.params.simulationId));
}

async function createWar(request, response) {
  await respondWith(response, 201, () => createWarRecord(request.params.simulationId, request.body));
}

async function previewWar(request, response) {
  await respondWith(response, 200, () => previewWarRecord(request.params.simulationId, request.body));
}

async function getWarDetail(request, response) {
  await respondWith(response, 200, () => getWarDetailRecord(request.params.simulationId, request.params.warId));
}

async function updateWar(request, response) {
  await respondWith(response, 200, () =>
    updateWarRecord(request.params.simulationId, request.params.warId, request.body)
  );
}

async function addWarParticipants(request, response) {
  await respondWith(response, 201, () =>
    addWarParticipantRecords(request.params.simulationId, request.params.warId, request.body)
  );
}

async function createPeaceAgreement(request, response) {
  await respondWith(response, 201, () =>
    createPeaceAgreementRecord(request.params.simulationId, request.params.warId, request.body)
  );
}

export { addWarParticipants, createPeaceAgreement, createWar, getWarDetail, listWars, previewWar, updateWar };

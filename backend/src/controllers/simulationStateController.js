import {
  createSimulationStateRecord,
  deleteSimulationStateRecord,
  updateSimulationStateRecord
} from '../services/simulationStateService.js';

function resolveStatusCode(message) {
  if (message === 'Simulacija nije pronadjena.' || message === 'Drzava nije pronadjena u ovoj simulaciji.') {
    return 404;
  }

  if (message.includes('ne moze biti obrisana')) {
    return 409;
  }

  return 400;
}

async function createState(request, response) {
  try {
    const simulation = await createSimulationStateRecord(request.params.simulationId, request.body);
    response.status(201).json({
      data: simulation
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

async function updateState(request, response) {
  try {
    const simulation = await updateSimulationStateRecord(
      request.params.simulationId,
      request.params.stateId,
      request.body
    );

    response.status(200).json({
      data: simulation
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

async function deleteState(request, response) {
  try {
    const simulation = await deleteSimulationStateRecord(request.params.simulationId, request.params.stateId);

    response.status(200).json({
      data: simulation
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

export { createState, deleteState, updateState };

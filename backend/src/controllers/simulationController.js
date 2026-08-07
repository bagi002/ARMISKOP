import {
  createSimulationRecord,
  deleteSimulationRecord,
  executeSimulationNextTurnRecord,
  getSimulationRecordById,
  listSimulationRecords
} from '../services/simulationService.js';

function resolveSimulationStatusCode(message) {
  if (message === 'Simulacija nije pronadjena.') {
    return 404;
  }

  return 400;
}

async function createSimulation(request, response) {
  try {
    const simulation = await createSimulationRecord(request.body);
    response.status(201).json({
      data: simulation
    });
  } catch (error) {
    response.status(400).json({
      message: error.message
    });
  }
}

async function listSimulations(_request, response, next) {
  try {
    const simulations = await listSimulationRecords();
    response.status(200).json({
      data: simulations
    });
  } catch (error) {
    next(error);
  }
}

async function getSimulation(request, response) {
  try {
    const simulation = await getSimulationRecordById(request.params.simulationId);
    response.status(200).json({
      data: simulation
    });
  } catch (error) {
    response.status(resolveSimulationStatusCode(error.message)).json({
      message: error.message
    });
  }
}

async function executeNextTurn(request, response) {
  try {
    const simulation = await executeSimulationNextTurnRecord(request.params.simulationId);
    response.status(200).json({
      data: simulation
    });
  } catch (error) {
    response.status(resolveSimulationStatusCode(error.message)).json({
      message: error.message
    });
  }
}

async function deleteSimulation(request, response) {
  try {
    const deletedSimulation = await deleteSimulationRecord(request.params.simulationId);
    response.status(200).json({
      data: deletedSimulation
    });
  } catch (error) {
    response.status(resolveSimulationStatusCode(error.message)).json({
      message: error.message
    });
  }
}

export { createSimulation, deleteSimulation, executeNextTurn, getSimulation, listSimulations };

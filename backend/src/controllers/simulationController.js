import {
  createSimulationRecord,
  getSimulationRecordById,
  listSimulationRecords
} from '../services/simulationService.js';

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
    const statusCode = error.message === 'Simulacija nije pronadjena.' ? 404 : 400;
    response.status(statusCode).json({
      message: error.message
    });
  }
}

export { createSimulation, getSimulation, listSimulations };
